// VIcePrep: a abertura do CNF que só prepara os shaders.
//
// O CNF compila os shaders na tela de carregamento da história e não tem comando para fazer isso antes. O VIceStation põe esta
// DLL em bin\xinput1_4.dll (ele importa XInput dali) só durante o preparo, e a tira no fim. Ela:
//   - mantém a janela do jogo atrás das outras, sem tomar o foco, e sem som;
//   - aperta A na tela inicial quando o VIceStation cria o arquivo de VICESTATION_CNF_PREP;
//   - pede ao jogo para fechar quando ele cria o mesmo arquivo com ".quit" no fim.
// Sem essa variável de ambiente, tudo passa direto para o XInput do Windows.
#include <windows.h>
#include <xinput.h>
#include <objbase.h>
#include <string>
#include <wchar.h>

static std::wstring g_flag;
static HWND g_window = nullptr;
static volatile ULONGLONG g_pressUntil = 0;

static FARPROC real(WORD ordinal) {
    static HMODULE dll = [] {
        wchar_t dir[MAX_PATH];
        GetSystemDirectoryW(dir, MAX_PATH);
        return LoadLibraryW((std::wstring(dir) + L"\\xinput1_4.dll").c_str());
    }();
    return dll ? GetProcAddress(dll, MAKEINTRESOURCEA(ordinal)) : nullptr;
}
template <class F, class... A> static DWORD pass(WORD ordinal, A... a) {
    auto f = reinterpret_cast<F>(real(ordinal));
    return f ? f(a...) : ERROR_DEVICE_NOT_CONNECTED;
}

DWORD WINAPI GetState_(DWORD user, XINPUT_STATE* s) {
    if (g_flag.empty()) return pass<decltype(&GetState_)>(2, user, s);
    if (user || !s) return ERROR_DEVICE_NOT_CONNECTED;
    const bool down = GetTickCount64() < g_pressUntil;
    *s = {};
    s->dwPacketNumber = down ? 2 : 1;
    s->Gamepad.wButtons = down ? XINPUT_GAMEPAD_A : 0;
    return ERROR_SUCCESS;
}
DWORD WINAPI SetState_(DWORD user, XINPUT_VIBRATION* v) {
    return g_flag.empty() ? pass<decltype(&SetState_)>(3, user, v) : user ? ERROR_DEVICE_NOT_CONNECTED : ERROR_SUCCESS;
}
DWORD WINAPI GetCapabilities_(DWORD user, DWORD flags, XINPUT_CAPABILITIES* c) {
    if (g_flag.empty()) return pass<decltype(&GetCapabilities_)>(4, user, flags, c);
    if (user || !c) return ERROR_DEVICE_NOT_CONNECTED;
    *c = {};
    c->Type = XINPUT_DEVTYPE_GAMEPAD;
    c->SubType = XINPUT_DEVSUBTYPE_GAMEPAD;
    c->Gamepad.wButtons = 0xF3FF;
    return ERROR_SUCCESS;
}

// ---- Funções do Windows que o cnf.exe importa ----
static HWND WINAPI GetForegroundWindow_() { return g_window ? g_window : GetForegroundWindow(); }
static BOOL WINAPI SetForegroundWindow_(HWND) { return TRUE; }
static BOOL WINAPI SetWindowPos_(HWND w, HWND after, int x, int y, int cx, int cy, UINT flags) {
    if (w == g_window) return SetWindowPos(w, HWND_BOTTOM, x, y, cx, cy, (flags & ~SWP_NOZORDER) | SWP_NOACTIVATE);
    return SetWindowPos(w, after, x, y, cx, cy, flags);
}
static BOOL WINAPI ShowWindowAsync_(HWND w, int how) { return ShowWindowAsync(w, w == g_window && how != SW_HIDE ? SW_SHOWNOACTIVATE : how); }
static HRESULT WINAPI CoCreateInstance_(REFCLSID cls, LPUNKNOWN outer, DWORD ctx, REFIID iid, LPVOID* out) {
    static const GUID devices = {0xBCDE0395, 0xE52F, 0x467C, {0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E}};
    // Sem aparelho de som: o preparo é mudo, e nada fica gravado no mixer do Windows.
    if (IsEqualGUID(cls, devices)) return REGDB_E_CLASSNOTREG;
    static auto next = reinterpret_cast<decltype(&CoCreateInstance)>(GetProcAddress(GetModuleHandleW(L"ole32.dll"), "CoCreateInstance"));
    return next ? next(cls, outer, ctx, iid, out) : E_FAIL;
}

static void patch(const char* dll, const char* name, void* to) {
    auto base = reinterpret_cast<BYTE*>(GetModuleHandleW(nullptr));
    auto nt = reinterpret_cast<IMAGE_NT_HEADERS*>(base + reinterpret_cast<IMAGE_DOS_HEADER*>(base)->e_lfanew);
    auto& dir = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT];
    if (!dir.VirtualAddress) return;
    for (auto d = reinterpret_cast<IMAGE_IMPORT_DESCRIPTOR*>(base + dir.VirtualAddress); d->Name; d++) {
        if (_stricmp(reinterpret_cast<char*>(base + d->Name), dll) || !d->OriginalFirstThunk) continue;
        auto n = reinterpret_cast<IMAGE_THUNK_DATA*>(base + d->OriginalFirstThunk);
        auto f = reinterpret_cast<IMAGE_THUNK_DATA*>(base + d->FirstThunk);
        for (; n->u1.AddressOfData; n++, f++) {
            if (IMAGE_SNAP_BY_ORDINAL(n->u1.Ordinal) || strcmp(reinterpret_cast<IMAGE_IMPORT_BY_NAME*>(base + n->u1.AddressOfData)->Name, name)) continue;
            DWORD old;
            if (!VirtualProtect(&f->u1.Function, sizeof(void*), PAGE_READWRITE, &old)) return;
            f->u1.Function = reinterpret_cast<ULONGLONG>(to);
            VirtualProtect(&f->u1.Function, sizeof(void*), old, &old);
            return;
        }
    }
}

static BOOL CALLBACK findGame(HWND w, LPARAM) {
    DWORD pid = 0;
    wchar_t cls[32] = L"";
    GetWindowThreadProcessId(w, &pid);
    if (pid != GetCurrentProcessId() || !GetClassNameW(w, cls, 32) || wcscmp(cls, L"sgaWindowClass")) return TRUE;
    g_window = w;
    return FALSE;
}
static DWORD WINAPI watch(LPVOID) {
    const std::wstring quit = g_flag + L".quit";
    HWND before = nullptr;
    ULONGLONG found = 0;
    for (;;) {
        const ULONGLONG now = GetTickCount64();
        if (!g_window) {
            EnumWindows(findGame, 0);
            if (g_window) {
                found = now;
                SetWindowLongPtrW(g_window, GWL_EXSTYLE, GetWindowLongPtrW(g_window, GWL_EXSTYLE) | WS_EX_NOACTIVATE);
            }
        }
        // O foco volta para quem o tinha, e a janela vai para o fundo, enquanto o jogo ainda está arrumando a dele.
        HWND front = GetForegroundWindow();
        if (front && front != g_window) before = front;
        if (g_window && now - found < 15000 && (front == g_window || now - found < 200)) {
            SetWindowPos(g_window, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS);
            if (front == g_window && before) SetForegroundWindow(before);
        }
        if (GetFileAttributesW(g_flag.c_str()) != INVALID_FILE_ATTRIBUTES && DeleteFileW(g_flag.c_str())) g_pressUntil = now + 250;
        if (g_window && GetFileAttributesW(quit.c_str()) != INVALID_FILE_ATTRIBUTES && DeleteFileW(quit.c_str())) PostMessageW(g_window, WM_CLOSE, 0, 0);
        Sleep(now - found < 15000 ? 15 : 100);
    }
}

BOOL WINAPI DllMain(HINSTANCE self, DWORD why, LPVOID) {
    if (why != DLL_PROCESS_ATTACH) return TRUE;
    DisableThreadLibraryCalls(self);
    wchar_t flag[1024];
    const DWORD n = GetEnvironmentVariableW(L"VICESTATION_CNF_PREP", flag, 1024);
    if (!n || n >= 1024) return TRUE;
    g_flag = flag;
    patch("USER32.dll", "GetForegroundWindow", reinterpret_cast<void*>(GetForegroundWindow_));
    patch("USER32.dll", "SetForegroundWindow", reinterpret_cast<void*>(SetForegroundWindow_));
    patch("USER32.dll", "SetWindowPos", reinterpret_cast<void*>(SetWindowPos_));
    patch("USER32.dll", "ShowWindowAsync", reinterpret_cast<void*>(ShowWindowAsync_));
    patch("ole32.dll", "CoCreateInstance", reinterpret_cast<void*>(CoCreateInstance_));
    if (HANDLE t = CreateThread(nullptr, 0, watch, nullptr, 0, nullptr)) CloseHandle(t);
    return TRUE;
}
