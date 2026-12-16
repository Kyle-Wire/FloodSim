// EXP-2026-613: spill levels (connected fill) by priority flood with a bucket queue on integer centimetres.
// Written fresh for the sea-level rise thread (16 Dec 2026), after Barnes, Lehman & Mulla (2014), "Priority-flood: an optimal
// depression-filling and watershed-labeling algorithm", Computers & Geosciences 62. No FloodSim or GPL code.
// f = the lowest possible highest point on an 8-connected path to a seed cell. Cells with z >= cap are walls (f = cap).
//   g++ -O2 -o pflood pflood.cpp && ./pflood z.bin seed.bin f.bin ny nx cap_cm
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <vector>
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

static void* map_unused(const char* p, size_t n, bool rw) {
  int fd = open(p, rw ? O_RDWR : O_RDONLY); if (fd < 0) { perror(p); exit(1); }
  void* a = mmap(nullptr, n, rw ? PROT_READ | PROT_WRITE : PROT_READ, MAP_SHARED, fd, 0);
  if (a == MAP_FAILED) { perror("mmap"); exit(1); } close(fd); return a;
}

static void readAll(const char* p, void* dst, size_t n) {
  FILE* fp = fopen(p, "rb"); if (!fp) { perror(p); exit(1); }
  size_t got = 0; while (got < n) { size_t k = fread((char*)dst + got, 1, n - got < (1u << 26) ? n - got : (1u << 26), fp); if (!k) break; got += k; }
  fclose(fp); if (got != n) { fprintf(stderr, "short read %s\n", p); exit(1); }
}

int main(int argc, char** argv) {
  if (argc < 7) { fprintf(stderr, "usage: pflood z.bin seed.bin f.bin ny nx cap_cm\n"); return 2; }
  const int64_t ny = atoll(argv[4]), nx = atoll(argv[5]); const int cap = atoi(argv[6]);
  const size_t N = (size_t)ny * nx;
  // f lives in RAM and starts as z: an unvisited cell's f is still its z, so no separate z array is needed
  std::vector<int16_t> f(N); readAll(argv[1], f.data(), N * 2);
  const int LO = -2000, NB = cap - LO + 1;             // buckets for levels -20.00 m .. cap
  std::vector<std::vector<uint32_t>> bucket(NB);
  std::vector<uint8_t> vis((N + 7) / 8, 0);
  auto seen = [&](size_t i) { return (vis[i >> 3] >> (i & 7)) & 1; };
  auto mark = [&](size_t i) { vis[i >> 3] |= (uint8_t)(1 << (i & 7)); };
  size_t nseed = 0;
  {
    FILE* fp = fopen(argv[2], "rb"); if (!fp) { perror(argv[2]); return 1; }
    std::vector<uint8_t> buf(1u << 24); size_t base = 0;
    while (base < N) { size_t k = fread(buf.data(), 1, buf.size(), fp); if (!k) break;
      for (size_t t = 0; t < k; t++) { size_t i = base + t; if (buf[t] && f[i] < cap) { int v = f[i] < LO ? LO : f[i]; f[i] = (int16_t)v; bucket[v - LO].push_back((uint32_t)i); mark(i); nseed++; } }
      base += k; }
    fclose(fp);
  }
  fprintf(stderr, "seeds %zu\n", nseed);
  size_t done = 0;
  for (int b = 0; b < NB; b++) {
    std::vector<uint32_t>& q = bucket[b];
    for (size_t t = 0; t < q.size(); t++) {
      size_t i = q[t]; int64_t r = i / nx, c = i % nx; done++;
      for (int dr = -1; dr <= 1; dr++) for (int dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        int64_t rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= ny || cc >= nx) continue;
        size_t n = (size_t)rr * nx + cc; if (seen(n)) continue;
        if (f[n] >= cap) continue;
        int v = f[n] > b + LO ? f[n] : b + LO; mark(n); f[n] = (int16_t)v;
        if (v == b + LO) q.push_back((uint32_t)n); else bucket[v - LO].push_back((uint32_t)n);
      }
    }
    std::vector<uint32_t>().swap(q);
  }
  size_t walls = 0;
  for (size_t i = 0; i < N; i++) if (!seen(i)) { f[i] = (int16_t)cap; walls++; }
  fprintf(stderr, "filled %zu, unreached or wall %zu\n", done, walls);
  FILE* fo = fopen(argv[3], "wb"); size_t put = 0; while (put < N) { size_t k = fwrite(f.data() + put, 2, N - put < (1u << 25) ? N - put : (1u << 25), fo); if (!k) break; put += k; }
  fclose(fo); if (put != N) { fprintf(stderr, "short write\n"); return 1; }
  return 0;
}
