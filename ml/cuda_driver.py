"""Minimal Windows CUDA 12 driver / NVRTC binding. Fail explicitly without CUDA."""
import ctypes as C
import os
from pathlib import Path
import time
import numpy as np

I, V, P, F = C.c_int, C.c_void_p, C.c_uint64, C.c_float
ref=C.byref

def check(rc, name):
    if rc:
        raise RuntimeError(f"{name} failed, code {rc}")

class GPU:
    def __init__(self):
        if os.name != 'nt' or C.sizeof(V)!=8:
            raise RuntimeError('This trainer requires 64-bit Windows and CUDA Toolkit 12.x.')
        folder=Path(os.environ['CUDA_PATH'])/'bin'
        self.path=os.add_dll_directory(str(folder))
        self.driver=C.WinDLL('nvcuda.dll')
        self.nv=C.WinDLL(str(folder/'nvrtc64_120_0.dll'))
        self.dev=I()
        self.ctx=V()
        self.mod=V()
        self.calls=0
        self.call('cuInit',0)
        self.call('cuDeviceGet',ref(self.dev),0)
        name=C.create_string_buffer(256)
        self.call('cuDeviceGetName',name,256,self.dev)
        major,minor,version,a,b=I(),I(),I(),I(),I()
        self.call('cuDeviceGetAttribute',ref(major),75,self.dev)
        self.call('cuDeviceGetAttribute',ref(minor),76,self.dev)
        self.call('cuDriverGetVersion',ref(version))
        check(self.nv.nvrtcVersion(ref(a),ref(b)),'nvrtcVersion')
        self.info=dict(device=name.value.decode(),compute=f'{major.value}.{minor.value}',
                       nvrtc=f'{a.value}.{b.value}',cuda_driver_api=version.value)
        self.call('cuDevicePrimaryCtxRetain',ref(self.ctx),self.dev)
        try:
            self.call('cuCtxSetCurrent',self.ctx)
            self.compile(f'compute_{major.value}{minor.value}')
        except BaseException:
            self.close()
            raise

    def call(self,name,*args):
        check(getattr(self.driver,name)(*args),name)

    def compile(self,arch):
        source=Path(__file__).with_name('softmax.cu').read_bytes()
        prog=V()
        check(self.nv.nvrtcCreateProgram(ref(prog),source,b'softmax.cu',0,None,None),'create')
        try:
            opts=(C.c_char_p*2)(b'--std=c++14',('--gpu-architecture='+arch).encode())
            result=self.nv.nvrtcCompileProgram(prog,len(opts),opts)
            size=C.c_size_t()
            if result:
                self.nv.nvrtcGetProgramLogSize(prog,ref(size))
                buf=C.create_string_buffer(size.value)
                self.nv.nvrtcGetProgramLog(prog,buf)
                raise RuntimeError(buf.value.decode())
            check(self.nv.nvrtcGetPTXSize(prog,ref(size)),'PTX size')
            ptx=C.create_string_buffer(size.value)
            check(self.nv.nvrtcGetPTX(prog,ptx),'PTX')
            self.call('cuModuleLoadData',ref(self.mod),ptx)
        finally:
            self.nv.nvrtcDestroyProgram(ref(prog))
        self.fn={}
        for key in ['logits','residual','update']:
            f=V()
            self.call('cuModuleGetFunction',ref(f),self.mod,key.encode())
            self.fn[key]=f

    def launch(self,name,blocks,*args):
        ptrs=(V*len(args))(*(C.addressof(arg) for arg in args))
        self.call('cuLaunchKernel',self.fn[name],blocks,1,1,128,1,1,0,None,ptrs,None)
        self.calls+=1

    def fit(self,X,y,k,epochs,lr,l2):
        x=np.ascontiguousarray(np.column_stack([X,np.ones(len(X))]),dtype=np.float32)
        y=np.ascontiguousarray(y,dtype=np.int32)
        n,d=x.shape
        assert n>0 and y.shape==(n,) and 0<=y.min()<=y.max()<k and np.isfinite(x).all()
        w=np.zeros((k,d),dtype=np.float32)
        out=np.empty((n,k),dtype=np.float32)
        alloc=[]
        def upload(a):
            ptr=P()
            self.call('cuMemAlloc_v2',ref(ptr),C.c_size_t(a.nbytes))
            alloc.append(ptr)
            self.call('cuMemcpyHtoD_v2',ptr,V(a.ctypes.data),C.c_size_t(a.nbytes))
            return ptr
        try:
            dx,dy,dw,dz=map(upload,[x,y,w,np.zeros_like(out)])
            sizes=I(n),I(d),I(k)
            trace=[]
            start=time.perf_counter()
            for epoch in range(epochs+1):
                self.launch('logits',n*k,dx,dw,dz,*sizes)
                if epoch in (0,1,10,50,100,epochs):
                    self.call('cuMemcpyDtoH_v2',V(out.ctypes.data),dz,C.c_size_t(out.nbytes))
                    loss=np.mean(np.logaddexp.reduce(out.astype('float64'),axis=1)-out[np.arange(n),y])
                    trace.append({'epoch':epoch,'cross_entropy':round(float(loss),7)})
                if epoch==epochs:
                    break
                self.launch('residual',(n+127)//128,dz,dy,I(n),I(k))
                self.launch('update',(k*d+127)//128,dx,dz,dw,*sizes,F(lr),F(l2))
            self.call('cuCtxSynchronize')
            seconds=time.perf_counter()-start
            self.call('cuMemcpyDtoH_v2',V(w.ctypes.data),dw,C.c_size_t(w.nbytes))
            # Reject any non-finite, unchanged or inconsistent output.
            assert np.isfinite(w).all() and trace[-1]['cross_entropy']<trace[0]['cross_entropy']
            np.testing.assert_allclose(x@w.T,out,atol=2e-5,rtol=1e-5)
            return w,{'seconds':round(seconds,5),'trace':trace,'array_bytes':x.nbytes+y.nbytes+w.nbytes+out.nbytes}
        finally:
            for ptr in alloc[::-1]:
                self.call('cuMemFree_v2',ptr)

    def close(self):
        if self.mod.value:
            self.call('cuModuleUnload',self.mod)
            self.mod=V()
        if self.ctx.value:
            self.call('cuDevicePrimaryCtxRelease_v2',self.dev)
            self.ctx=V()
        self.path.close()
