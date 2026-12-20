// A demo dispatcher can only allocate freshly confirmed, suitable spaces.
permit (
    principal == Role::"dispatcher",
    action == Action::"reserve",
    resource is Shelter
) when {
    context.requestOpen && context.accepting &&
    context.places > 0 &&
    context.available >= context.places &&
    context.minutesOld >= 0 && context.minutesOld < 30 &&
    (!context.family || context.familySpace) &&
    (!context.accessible || context.stepFree)
};
