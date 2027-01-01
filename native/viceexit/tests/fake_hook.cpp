// Um ViceHook.dll de mentira: guarda a linha, a página e o hook, e deixa o teste apertar os botões.
#include <windows.h>
#include <intrin.h>

#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>

#define API extern "C" __declspec(dllexport)
using RowFn = void (*)(int, void*);
using PushFn = uint64_t (*)(void*, uint32_t, const char*, const void*, uint8_t, uint32_t);

static struct { int id = 0; std::string label; RowFn fn = nullptr; void* ctx = nullptr; } g_row;
static int g_next = 1, g_page = 0, g_pressed = 0, g_ready = 1, g_autosave = 0;
static bool g_up = false;
static std::string g_shown;
static uint32_t g_look = 1;
static PushFn g_detour;

// "O jogo": a função que abre a página, e o trecho que a chama, com os bytes que o plugin procura.
static uint64_t gamePush(void*, uint32_t, const char*, const void*, uint8_t, uint32_t look) { return g_look = look, 7; }
static uint8_t g_code[64] = {0xE8, 0, 0, 0, 0, 0x8B, 0x4B, 0x34, 0x89, 0xFA, 0x49, 0x89, 0xF0, 0x4D, 0x89, 0xF1, 0xC6, 0x44, 0x24, 0x20, 0, 0x89, 0x4C, 0x24, 0x28, 0x48, 0x89, 0xC1, 0xE8};

API void logLine(const char* text) { printf("  log: %s\n", text); }
API int getHookFeature(const char*) { return g_ready; }
API int pauseRowAdd(const char* label, const char*, RowFn fn, void* ctx) {
    if (g_row.id) return 0;
    g_row.label = label, g_row.fn = fn, g_row.ctx = ctx;
    return g_row.id = g_next++;
}
API BOOL pauseRowRemove(int id) { return g_row.id == id ? (g_row.id = 0, TRUE) : FALSE; }
API BOOL pauseRowInfo(int id, void*) { return id && g_row.id == id; }
API int alertOpen(const char* heading, const char* body, const char* buttons) {
    g_shown = std::string(heading) + "|" + body + "|" + buttons;
    const volatile uint64_t page = (g_detour ? g_detour : gamePush)(nullptr, 0, body, nullptr, 0, 0);
    g_up = page != 0, g_pressed = 0;
    return g_page = g_next++;
}
API int alertPoll(int id) { return id != g_page ? -1 : static_cast<int>(InterlockedExchange(reinterpret_cast<long*>(&g_pressed), 0)); }
API int alertState(int id) { return id != g_page ? -1 : (g_up ? 1 : 0) | (g_pressed ? 2 : 0); }
API BOOL alertClose(int id) { return id == g_page ? (g_page = 0, g_up = false, TRUE) : FALSE; }
API int autosaveRunning() { return g_autosave; }
API void* patternFind(const char*, int* count) {
    const int32_t rel = 0;  // o destino é o byte logo depois da chamada; o hook de mentira não escreve nele
    memcpy(g_code + 29, &rel, 4);
    return *count = 1, g_code;
}
API int hookInstall(HMODULE, void* target, void* detour, void** original, const void*, int) {
    if (target != g_code + 33) return 0;
    g_detour = reinterpret_cast<PushFn>(detour), *original = reinterpret_cast<void*>(&gamePush);
    return 1;
}

// ---- Para o teste ----
API const char* testRow() { return g_row.id ? g_row.label.c_str() : ""; }
API int testPick() {  // como o hkRoute: a função roda e, se a linha continuar lá com o mesmo número, o ViceHook abriria a página dele
    const int id = g_row.id;
    g_row.fn(id, g_row.ctx);
    return g_row.id == id;
}
API const char* testPage() { return g_up ? g_shown.c_str() : ""; }
API uint32_t testLook() { return g_look; }
API uint32_t testGameLook(uint32_t look) { return look; }
API PushFn testPush() { return g_detour; }
API void testPress(int button) { g_pressed = button, g_up = false; }
API void testSet(int ready, int autosave) { g_ready = ready, g_autosave = autosave; }
