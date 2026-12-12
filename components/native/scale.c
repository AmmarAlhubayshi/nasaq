#include <stdio.h>
#include <math.h>

/* Fixed contract emitted canonically by the trusted host, not a generic JSON parser. */
int main(void) {
    char buffer[256];
    double value;
    int consumed = 0;
    size_t count = fread(buffer, 1, sizeof(buffer) - 1, stdin);
    buffer[count] = '\0';
    if (sscanf(buffer, "{\"value\":%lf}%n", &value, &consumed) != 1 ||
        consumed == 0 || buffer[consumed] != '\0' || !isfinite(value) || fabs(value) > 1e9) {
        fputs("Invalid NumberValue contract", stderr);
        return 1;
    }
    printf("{\"value\":%.17g}", value * 2.0);
    return 0;
}
