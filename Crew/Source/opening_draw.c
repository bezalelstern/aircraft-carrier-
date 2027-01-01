/* A small software renderer for the previews of the opening clips. No browser and no graphics card.
   gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC opening_draw.c -o /tmp/opening_draw.so -lm
   Triangles with one colour texture, a normal map, one sun with a shadow map, sky light and a deck at y 0. */
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef unsigned char u8;
typedef struct { float x, y, z; } v3;
static inline v3 V(float x, float y, float z) { v3 a = {x, y, z}; return a; }
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline v3 mul(v3 a, float k) { return V(a.x * k, a.y * k, a.z * k); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline v3 crs(v3 a, v3 b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline v3 unit(v3 a) { float l = sqrtf(dot(a, a)); return l > 1e-12f ? mul(a, 1 / l) : V(0, 1, 0); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static float LIN[256]; static int ready = 0;
static void init(void) { if (ready) return; for (int i = 0; i < 256; i++) { float c = i / 255.f; LIN[i] = c <= .04045f ? c / 12.92f : powf((c + .055f) / 1.055f, 2.4f); } ready = 1; }
static inline v3 texel(const u8 *t, int n, float u, float v, int lin) {
  u = (u - floorf(u)) * n - .5f; v = (v - floorf(v)) * n - .5f; int x = floorf(u), y = floorf(v); float fx = u - x, fy = v - y; v3 o = {0, 0, 0};
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { const u8 *p = t + 3 * (((y + j) & (n - 1)) * (size_t)n + ((x + i) & (n - 1))); float w = (i ? fx : 1 - fx) * (j ? fy : 1 - fy);
    if (lin) { o.x += w * LIN[p[0]]; o.y += w * LIN[p[1]]; o.z += w * LIN[p[2]]; } else { o.x += w * p[0] / 255.f; o.y += w * p[1] / 255.f; o.z += w * p[2] / 255.f; } }
  return o;
}
static float hash(int x, int y) { unsigned h = x * 374761393u + y * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffff) / 65535.f; }
static float noise(float x, float y) { int i = floorf(x), j = floorf(y); float u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
/* pos, nrm: world space. uv: below 0 means the vertex colour alone. col: vertex colour, linear, multiplies the texture.
   cam: eye, right, up, forward (12 floats), foc: focal length over half the picture height. mode: 0 lit, 1 black against the sky. */
void draw(int W, int H, int nv, const float *pos, const float *nrm, const float *uv, const float *col, int nt, const int *idx,
          const u8 *tex, const u8 *rel, int tn, const float *cam, float foc, const float *sunv, int mode, const float *origin, u8 *out) {
  init(); int S = 2, w = W * S, h = H * S; float *zb = malloc(sizeof(float) * w * h); int *ib = malloc(sizeof(int) * w * h);
  for (int i = 0; i < w * h; i++) { zb[i] = 0; ib[i] = -1; }                 /* zb holds 1/z */
  v3 E = V(cam[0], cam[1], cam[2]), R = V(cam[3], cam[4], cam[5]), U = V(cam[6], cam[7], cam[8]), F = V(cam[9], cam[10], cam[11]), sun = unit(V(sunv[0], sunv[1], sunv[2]));
  const v3 *P = (const v3 *)pos, *N = (const v3 *)nrm, *C = (const v3 *)col; float k = foc * h * .5f, *s = malloc(sizeof(float) * 3 * nv);
  /* shadow map, orthographic along the sun, 3.6 m wide around the origin */
  int M = 1400; float half = 2.2f, *sm = malloc(sizeof(float) * M * M); for (int i = 0; i < M * M; i++) sm[i] = -1e9f;
  v3 sr = unit(crs(V(0, 1, 0), sun)), su = crs(sun, sr), O = V(origin[0], origin[1] + .8f, origin[2]); float *q = malloc(sizeof(float) * 3 * nv);
#pragma omp parallel for
  for (int i = 0; i < nv; i++) { v3 d = sub(P[i], E); float z = dot(d, F); s[3 * i] = w * .5f + k * dot(d, R) / z; s[3 * i + 1] = h * .5f - k * dot(d, U) / z; s[3 * i + 2] = z;
    d = sub(P[i], O); q[3 * i] = (dot(d, sr) / half * .5f + .5f) * M; q[3 * i + 1] = (dot(d, su) / half * .5f + .5f) * M; q[3 * i + 2] = dot(d, sun); }
  for (int t = 0; t < nt; t++) { const float *a = q + 3 * idx[3 * t], *b = q + 3 * idx[3 * t + 1], *c = q + 3 * idx[3 * t + 2]; float A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (fabsf(A) < 1e-9f) continue;
    int x0 = fmaxf(0, floorf(fminf(a[0], fminf(b[0], c[0])))), x1 = fminf(M - 1, ceilf(fmaxf(a[0], fmaxf(b[0], c[0])))), y0 = fmaxf(0, floorf(fminf(a[1], fminf(b[1], c[1])))), y1 = fminf(M - 1, ceilf(fmaxf(a[1], fmaxf(b[1], c[1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + .5f, py = y + .5f, u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / A, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / A, r = 1 - u - v; if (u < 0 || v < 0 || r < 0) continue; float z = u * a[2] + v * b[2] + r * c[2]; if (z > sm[y * M + x]) sm[y * M + x] = z; } }
  /* visibility */
#pragma omp parallel for schedule(dynamic)
  for (int band = 0; band < 32; band++) { int ya = band * h / 32, yb = (band + 1) * h / 32;
    for (int t = 0; t < nt; t++) { const float *a = s + 3 * idx[3 * t], *b = s + 3 * idx[3 * t + 1], *c = s + 3 * idx[3 * t + 2]; if (a[2] < .03f || b[2] < .03f || c[2] < .03f) continue;
      int y0 = fmaxf(ya, floorf(fminf(a[1], fminf(b[1], c[1])))), y1 = fminf(yb - 1, ceilf(fmaxf(a[1], fmaxf(b[1], c[1])))); if (y0 > y1) continue;
      int x0 = fmaxf(0, floorf(fminf(a[0], fminf(b[0], c[0])))), x1 = fminf(w - 1, ceilf(fmaxf(a[0], fmaxf(b[0], c[0])))); float A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (fabsf(A) < 1e-9f) continue; float ia = 1 / a[2], ibz = 1 / b[2], ic = 1 / c[2];
      for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + .5f, py = y + .5f, u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / A, v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / A, r = 1 - u - v; if (u < 0 || v < 0 || r < 0) continue; float z = u * ia + v * ibz + r * ic; if (z > zb[y * w + x]) { zb[y * w + x] = z; ib[y * w + x] = t; } } } }
  /* shade */
  float *acc = calloc((size_t)W * H * 3, sizeof(float));
#pragma omp parallel for schedule(dynamic, 8)
  for (int Y = 0; Y < H; Y++) for (int y = Y * S; y < Y * S + S; y++) for (int x = 0; x < w; x++) {
    v3 d = add(F, add(mul(R, (x + .5f - w * .5f) / k), mul(U, (h * .5f - y - .5f) / k))), c; int t = ib[y * w + x]; v3 p, n, alb; float sp = 0; int sky = 0;
    if (t >= 0) { int A = idx[3 * t], B = idx[3 * t + 1], D = idx[3 * t + 2]; const float *a = s + 3 * A, *b = s + 3 * B, *e = s + 3 * D; float Z = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]), px = x + .5f, py = y + .5f;
      float u = ((b[0] - px) * (e[1] - py) - (b[1] - py) * (e[0] - px)) / Z / a[2], v = ((e[0] - px) * (a[1] - py) - (e[1] - py) * (a[0] - px)) / Z / b[2], r = (1 / zb[y * w + x]); u *= r; v *= r; r = 1 - u - v;
      p = add(E, mul(d, 1 / zb[y * w + x])); n = unit(add(add(mul(N[A], u), mul(N[B], v)), mul(N[D], r))); alb = add(add(mul(C[A], u), mul(C[B], v)), mul(C[D], r));
      if (uv[2 * A] >= 0) { float tu = u * uv[2 * A] + v * uv[2 * B] + r * uv[2 * D], tv = u * uv[2 * A + 1] + v * uv[2 * B + 1] + r * uv[2 * D + 1]; v3 m = texel(tex, tn, tu, tv, 1); alb = V(alb.x * m.x, alb.y * m.y, alb.z * m.z);
        if (rel) { v3 e1 = sub(P[B], P[A]), e2 = sub(P[D], P[A]); float a1 = uv[2 * B] - uv[2 * A], b1 = uv[2 * B + 1] - uv[2 * A + 1], a2 = uv[2 * D] - uv[2 * A], b2 = uv[2 * D + 1] - uv[2 * A + 1], q_ = a1 * b2 - a2 * b1; if (fabsf(q_) > 1e-12f) { v3 T = sub(mul(e1, b2), mul(e2, b1)), Bt = sub(mul(e2, a1), mul(e1, a2)); if (q_ < 0) { T = mul(T, -1); Bt = mul(Bt, -1); } T = unit(sub(T, mul(n, dot(T, n)))); Bt = unit(sub(Bt, mul(n, dot(Bt, n)))); v3 m2 = texel(rel, tn, tu, tv, 0); n = unit(add(mul(n, m2.z * 2 - 1), add(mul(T, (m2.x * 2 - 1)), mul(Bt, -(m2.y * 2 - 1))))); } } sp = .10f; } else sp = .25f;
      if (dot(n, d) > 0 && uv[2 * A] < 0) n = mul(n, -1); }
    else if (d.y < -1e-4f && E.y > 0 && mode != 2) { float l = -E.y / d.y; p = add(E, mul(d, l)); n = V(0, 1, 0); float g = .75f + .35f * noise(p.x * 90, p.z * 90) + .25f * noise(p.x * 2.3f + 7, p.z * 2.3f); alb = V(.075f * g, .080f * g, .086f * g);
      float far = l * sqrtf(dot(d, d)), px = .7f * far / k + .004f, gx = fabsf(p.x - roundf(p.x)), gz = fabsf(p.z - roundf(p.z)), line = fmaxf(1 - clampf((gx - .006f) / px, 0, 1), 1 - clampf((gz - .006f) / px, 0, 1)); line *= clampf(1.6f - far * .09f, 0, 1); alb = add(alb, V(.10f * line, .10f * line, .09f * line)); sp = .02f; float fog = 1 - expf(-far * .012f); if (l > 300) sky = 1; else if (fog > .9f) sky = 1; }
    else { sky = 1; p = n = alb = V(0, 0, 0); }
    v3 v = unit(d); float hgt = t < 0 && v.y > 0 ? powf(v.y, .55f) : 0; v3 air = add(mul(V(.66f, .73f, .80f), 1 - hgt), mul(V(.20f, .36f, .58f), hgt));
    if (mode == 1) { float b = t >= 0 ? .012f : sky ? .95f : .30f; c = t >= 0 ? V(b, b, b * 1.1f) : sky ? V(1.0f, .72f, .42f) : V(b * .9f, b * .62f, b * .4f); }
    else if (sky) c = air;
    else { v3 o = sub(p, O); float u = (dot(o, sr) / half * .5f + .5f) * M, w2 = (dot(o, su) / half * .5f + .5f) * M, z = dot(o, sun), lit = 0; int cnt = 0; float ndl = dot(n, sun);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int a = u + i * 1.6f, b = w2 + j * 1.6f; cnt++; if (a < 0 || b < 0 || a >= M || b >= M || sm[b * M + a] < z + .012f + .01f * (1 - clampf(ndl, 0, 1))) lit += 1; } lit /= cnt;
      float sky_ = .5f + .5f * n.y; v3 amb = add(mul(V(.42f, .52f, .66f), sky_), mul(V(.16f, .15f, .14f), 1 - sky_)); if (t < 0) { float near = 0; (void)near; } v3 L = add(mul(V(2.7f, 2.5f, 2.15f), fmaxf(ndl, 0) * lit), amb);
      v3 hv = unit(sub(sun, v)); float spec = sp * powf(fmaxf(dot(n, hv), 0), 28) * lit * 2.2f; c = V(alb.x * L.x + spec, alb.y * L.y + spec, alb.z * L.z + spec);
      if (t < 0) { float far = sqrtf(dot(sub(p, E), sub(p, E))), f = 1 - expf(-far * .012f); c = add(mul(c, 1 - f), mul(air, f)); } }
    float *o = acc + 3 * (Y * (size_t)W + x / S); o[0] += c.x; o[1] += c.y; o[2] += c.z; }
#pragma omp parallel for
  for (int i = 0; i < W * H * 3; i++) { float x = acc[i] / (S * S) * .86f; if (mode == 0) x = x * (2.51f * x + .03f) / (x * (2.43f * x + .59f) + .14f); x = clampf(x, 0, 1); x = x <= .0031308f ? x * 12.92f : 1.055f * powf(x, 1 / 2.4f) - .055f; out[i] = (u8)(x * 255 + .5f); }
  free(acc); free(zb); free(ib); free(s); free(sm); free(q);
}
