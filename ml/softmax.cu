// Resident full-batch multinomial logistic regression. Layout X[N,D], W[K,D].
// Each example/class gets one block. Width must match the 128-thread launcher.
extern "C" __global__ void logits(const float* x, const float* w, float* z,
                                  int n, int d, int k) {
    const int output = blockIdx.x, t = threadIdx.x;
    if (output >= n*k) return;
    __shared__ float sums[128];
    float value = 0.0f;
    for (int j = t; j < d; j += 128)
        value += x[(output/k)*d+j] * w[(output%k)*d+j];
    sums[t] = value;
    __syncthreads();
    for (int stride=64; stride>0; stride>>=1) {
        if (t < stride) sums[t] += sums[t+stride];
        __syncthreads();
    }
    if (t == 0) z[output] = sums[0];
}

extern "C" __global__ void residual(float* z, const int* labels, int n, int k) {
    int i = blockIdx.x*blockDim.x+threadIdx.x;
    if (i >= n) return;
    float* v = z + i*k;
    float mx=v[0];
    for (int c=1; c<k; c++) mx=fmaxf(mx,v[c]);
    float denominator=0;
    for (int c=0; c<k; c++) {
        v[c]=expf(v[c]-mx);
        denominator+=v[c];
    }
    for (int c=0; c<k; c++)
        v[c]=(v[c]/denominator-(float)(labels[i]==c))/n;
}

extern "C" __global__ void update(const float* x, const float* errors, float* w,
                                  int n, int d, int k, float rate, float decay) {
    int idx=blockIdx.x*blockDim.x+threadIdx.x;
    if (idx >= d*k) return;
    int c=idx/d, j=idx%d;
    float g=0;
    for (int i=0; i<n; i++) g += errors[i*k+c]*x[i*d+j];
    // The last column contains ones. Do not shrink the intercept.
    if (j != d-1) g += decay*w[idx];
    w[idx] -= rate*g;
}
