// VIceExit: a linha "Sair do jogo" no menu de pausa do GTA 6, abaixo de Configurações. Plugin do ViceHook 0.29.2 ou mais novo.
//
// Escolher a linha abre a página de aviso do próprio jogo com "Sair" e "Voltar". Só depois do "Sair" o jogo fecha: espera o
// autosave que estiver sendo gravado, pede para a janela fechar (como o X dela) e, se o jogo travar, encerra o processo.
//
// Com o menu de pausa aberto nenhum script do jogo roda: quem acompanha a página é uma thread daqui. Nada usa natives.
// Os textos vêm do VIceExit.ini ao lado, escrito pelo VIceStation no idioma do jogador.
#include <windows.h>
#include <intrin.h>

#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <mutex>
#include <string>

extern "C" IMAGE_DOS_HEADER __ImageBase;
#define SELF reinterpret_cast<HMODULE>(&__ImageBase)

namespace {

using RowFn = void (*)(int, void*);
struct RowInfo { int ready, inList, focused, opened, pageOpen; };

// Pelo nome, e não por importação: sem o ViceHook, ou com um antigo, o plugin só fica parado.
struct Hook {
    HMODULE dll;
    void (*logLine)(const char*);
    int (*getHookFeature)(const char*);
    int (*pauseRowAdd)(const char*, const char*, RowFn, void*);
    BOOL (*pauseRowRemove)(int);
    BOOL (*pauseRowInfo)(int, RowInfo*);
    int (*alertOpen)(const char*, const char*, const char*);
    int (*alertPoll)(int);
    int (*alertState)(int);
    BOOL (*alertClose)(int);
    int (*autosaveRunning)();
    void* (*patternFind)(const char*, int*);
    int (*hookInstall)(HMODULE, void*, void*, void**, const void*, int);
} vh;

struct Texts {
    std::string row = "Quit game", heading = "Quit game?", body = "Anything since your last save will be lost.", yes = "Quit", no = "Back";
} g_texts;

constexpr ULONGLONG kTooSoon = 400;       // o A que escolheu a linha ainda pode estar apertado: não vale como resposta
constexpr DWORD kSaveWait = 15000;        // o autosave leva um instante
constexpr DWORD kCloseWait = 20000;       // os motores nativos gravam o que prepararam antes de sair (igual ao stopGame do VIceStation)

std::mutex g_setup;
std::atomic<int> g_row{0}, g_page{0};
std::atomic<bool> g_leaving{false};
std::atomic<ULONGLONG> g_openedAt{0}, g_closedAt{0};

void say(const std::string& text) {
    if (vh.logLine) vh.logLine(("[VIceExit] " + text).c_str());
}

template <class T> bool bind(T& fn, const char* name) {
    fn = reinterpret_cast<T>(reinterpret_cast<void*>(GetProcAddress(vh.dll, name)));
    return fn != nullptr;
}

bool connect() {
    if (vh.dll) return vh.pauseRowAdd != nullptr;
    const HMODULE dll = GetModuleHandleW(L"ViceHook.dll");
    if (!dll) return false;
    vh.dll = dll;
    bind(vh.logLine, "logLine"), bind(vh.autosaveRunning, "autosaveRunning"), bind(vh.patternFind, "patternFind"), bind(vh.hookInstall, "hookInstall");
    const bool all = bind(vh.getHookFeature, "getHookFeature") & bind(vh.pauseRowRemove, "pauseRowRemove") & bind(vh.pauseRowInfo, "pauseRowInfo") &
                     bind(vh.alertOpen, "alertOpen") & bind(vh.alertPoll, "alertPoll") & bind(vh.alertState, "alertState") & bind(vh.alertClose, "alertClose");
    if (!all || !bind(vh.pauseRowAdd, "pauseRowAdd")) {
        vh.pauseRowAdd = nullptr;
        say("this ViceHook is too old for a pause menu row (0.29.2 or newer is needed)");
        return false;
    }
    return true;
}

void readTexts() {
    wchar_t path[MAX_PATH];
    const DWORD n = GetModuleFileNameW(SELF, path, MAX_PATH);
    if (!n || n >= MAX_PATH) return;
    std::wstring file(path, n);
    std::ifstream in(file.substr(0, file.find_last_of(L'.')) + L".ini", std::ios::binary);
    const struct { const char* key; std::string* to; size_t max; } keys[] = {
        {"row", &g_texts.row, 127}, {"heading", &g_texts.heading, 127}, {"body", &g_texts.body, 500}, {"yes", &g_texts.yes, 63}, {"no", &g_texts.no, 63}};
    for (std::string line; std::getline(in, line);) {
        while (!line.empty() && static_cast<unsigned char>(line.back()) <= ' ') line.pop_back();
        const size_t eq = line.find('=');
        if (eq == std::string::npos || eq + 1 == line.size()) continue;
        const std::string value = line.substr(eq + 1);
        bool clean = true;
        for (unsigned char c : value) clean &= c >= ' ';
        for (const auto& k : keys)
            if (clean && value.size() <= k.max && line.compare(0, eq, k.key) == 0) *k.to = value;
    }
}

// ---- A aparência da página -------------------------------------------------
// Até a 0.39.0 o ViceHook abre as páginas dele sem dizer ao jogo qual aparência usar, e o texto sai branco no branco
// (corrigido no repositório dele em 2026-12-31). Aqui entra a aparência comum, só nas páginas que o ViceHook abre.
using PushFn = uint64_t (*)(void*, uint32_t, const char*, const void*, uint8_t, uint32_t);
constexpr uint32_t kLook = 0x9E2894F1;
constexpr char kPushCall[] = "E8 ? ? ? ? 8B 4B 34 89 FA 49 89 F0 4D 89 F1 C6 44 24 20 00 89 4C 24 28 48 89 C1 E8 ? ? ? ?";
PushFn g_push;

uint64_t pushWithLook(void* manager, uint32_t heading, const char* body, const void* buttons, uint8_t flag, uint32_t look) {
    HMODULE from = nullptr;
    if (!look && GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT, static_cast<LPCWSTR>(_ReturnAddress()), &from) && from == vh.dll) look = kLook;
    const uint64_t page = g_push(manager, heading, body, buttons, flag, look);
    return page;
}

void fixLook() {
    if (!vh.patternFind || !vh.hookInstall) return;
    int count = 0;
    const auto* call = static_cast<const uint8_t*>(vh.patternFind(kPushCall, &count));
    if (!call || count != 1) return say("the alert page's code was not found: its text may be hard to read");
    int32_t to;
    memcpy(&to, call + 29, 4);
    void* original = nullptr;
    if (!vh.hookInstall(SELF, const_cast<uint8_t*>(call) + 33 + to, reinterpret_cast<void*>(&pushWithLook), &original, nullptr, 0))
        return say("the alert page keeps ViceHook's look: its text may be hard to read");
    g_push = reinterpret_cast<PushFn>(original);
}

// ---- Fechar o jogo -----------------------------------------------------------
BOOL CALLBACK askToClose(HWND window, LPARAM asked) {
    DWORD pid = 0;
    GetWindowThreadProcessId(window, &pid);
    // A camada de desenho do ViceHook e as janelas de ferramenta não são o jogo.
    if (pid != GetCurrentProcessId() || !IsWindowVisible(window) || GetWindow(window, GW_OWNER) || (GetWindowLongW(window, GWL_EXSTYLE) & (WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT))) return TRUE;
    if (PostMessageW(window, WM_CLOSE, 0, 0)) ++*reinterpret_cast<int*>(asked);
    return TRUE;
}

void leave() {
    say("quit requested from the pause menu");
    for (const ULONGLONG end = GetTickCount64() + kSaveWait; vh.autosaveRunning && vh.autosaveRunning() == 1 && GetTickCount64() < end;) Sleep(50);
    int asked = 0;
    EnumWindows(askToClose, reinterpret_cast<LPARAM>(&asked));
    if (asked) Sleep(kCloseWait);  // o processo acaba aqui, se o jogo fechar sozinho
    say(asked ? "the game did not close on its own: ending it" : "no window to close: ending the game");
    TerminateProcess(GetCurrentProcess(), 0);
}

DWORD WINAPI watchPage(void* arg) {
    const int page = static_cast<int>(reinterpret_cast<intptr_t>(arg));
    bool quit = false;
    for (;;) {
        Sleep(30);
        const int state = vh.alertState(page);  // antes da resposta: a página que some com um botão ainda o tem para dar
        const int pressed = vh.alertPoll(page);
        if (g_leaving.load()) { quit = true; break; }
        if (pressed > 0) { quit = pressed == 1 && GetTickCount64() - g_openedAt.load() >= kTooSoon; break; }
        if (state < 0 || pressed < 0 || !(state & 1)) break;
    }
    vh.alertClose(page);
    g_closedAt = GetTickCount64();
    g_page = 0;
    if (quit) g_leaving = true, leave();
    return 0;
}

void onPick(int id, void*);

bool addRow() {
    g_row = vh.pauseRowAdd(g_texts.row.c_str(), nullptr, onPick, nullptr);
    return g_row.load() != 0;
}

// Na thread da interface do jogo: tem de ser curto.
void onPick(int id, void*) {
    // O ViceHook abriria a página dele, só com "Back". Tirada durante a própria escolha, a linha não abre nada; volta em
    // seguida, no mesmo lugar da lista.
    vh.pauseRowRemove(id);
    addRow();
    const ULONGLONG now = GetTickCount64();
    if (g_leaving.load()) return;
    if (g_page.load()) {
        // Num PC lento o A pode chegar à lista com a página na tela, em vez de chegar a ela. É a resposta do jogador.
        if (now - g_openedAt.load() >= kTooSoon) g_leaving = true;
        return;
    }
    if (now - g_closedAt.load() < 500) return;  // o botão que fechou a página chega também à lista
    const int page = vh.alertOpen(g_texts.heading.c_str(), g_texts.body.c_str(), (g_texts.yes + "\n" + g_texts.no).c_str());
    if (!page) return say("the question could not be opened: nothing was closed");
    g_openedAt = now, g_page = page;
    const HANDLE thread = CreateThread(nullptr, 0, watchPage, reinterpret_cast<void*>(static_cast<intptr_t>(page)), 0, nullptr);
    if (thread) return void(CloseHandle(thread));
    vh.alertClose(page);
    g_page = 0;
}

/** Põe a linha, uma vez. Falso: ainda não dá (o ViceHook não está pronto). */
bool setup() {
    std::lock_guard<std::mutex> lock(g_setup);
    if (!connect() || !vh.getHookFeature("pauseRowAdd") || !vh.getHookFeature("alertOpen")) return false;
    RowInfo info{};
    if (g_row.load() && vh.pauseRowInfo(g_row.load(), &info)) return true;
    readTexts();
    fixLook();
    if (!addRow()) return false;
    say("v1.0.0 ready: \"" + g_texts.row + "\" is in the pause menu");
    return true;
}

// Para o port que carrega os plugins por conta própria: aí o ViceHook não chama o ViceHookOnLoad.
DWORD WINAPI lateStart(void*) {
    for (int i = 0; i < 120; i++) {
        Sleep(1000);
        if (setup()) return 0;
    }
    say("no row in the pause menu: this ViceHook has pause rows off (they are off while VISE runs)");
    return 0;
}

}  // namespace

extern "C" __declspec(dllexport) void ViceHookOnLoad() { setup(); }

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID) {
    if (reason == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(module);
        // As threads daqui não podem perder o código num recarregamento dos plugins.
        HMODULE self;
        GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_PIN, reinterpret_cast<LPCWSTR>(&__ImageBase), &self);
        if (const HANDLE thread = CreateThread(nullptr, 0, lateStart, nullptr, 0, nullptr)) CloseHandle(thread);
    }
    return TRUE;
}
