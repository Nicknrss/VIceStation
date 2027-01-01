// Carrega o VIceExit.asi de verdade com o ViceHook de mentira. Cada caso que fecha o "jogo" roda num processo próprio.
#include <windows.h>

#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>

static HMODULE g_hook;
template <class R, class... A> static R call(const char* name, A... a) { return reinterpret_cast<R (*)(A...)>(reinterpret_cast<void*>(GetProcAddress(g_hook, name)))(a...); }
static void check(bool ok, const char* what) {
    printf("%s %s\n", ok ? "ok  " : "FAIL", what);
    fflush(stdout);
    if (!ok) ExitProcess(99);
}
static bool g_stubborn;
static ULONGLONG g_askedAt;
static LRESULT CALLBACK windowProc(HWND w, UINT m, WPARAM a, LPARAM b) {
    if (m == WM_CLOSE) {
        g_askedAt = GetTickCount64();
        if (!g_stubborn) ExitProcess(40);  // 40: o jogo fechou pelo pedido, e não à força (0)
        return 0;
    }
    return DefWindowProcW(w, m, a, b);
}
static void pump(DWORD ms) {
    for (const ULONGLONG end = GetTickCount64() + ms; GetTickCount64() < end; Sleep(5))
        for (MSG m; PeekMessageW(&m, nullptr, 0, 0, PM_REMOVE);) DispatchMessageW(&m);
}
static std::string page() { return call<const char*>("testPage"); }

static int child(const std::string& mode) {
    setvbuf(stdout, nullptr, _IONBF, 0);
    WNDCLASSW c{};
    c.lpfnWndProc = windowProc, c.lpszClassName = L"Jogo", c.hInstance = GetModuleHandleW(nullptr);
    RegisterClassW(&c);
    if (mode != "nowindow") CreateWindowExW(WS_EX_NOACTIVATE, L"Jogo", L"Jogo", WS_POPUP | WS_VISIBLE, 0, 0, 4, 4, nullptr, nullptr, c.hInstance, nullptr);
    g_stubborn = mode == "stubborn";
    g_hook = LoadLibraryW(L"ViceHook.dll");
    check(g_hook != nullptr, "ViceHook de mentira");
    if (mode == "late") call<void>("testSet", 0, 0);
    const HMODULE asi = LoadLibraryW(L"VIceExit.asi");
    check(asi != nullptr, "o plugin carrega");
    const auto onLoad = reinterpret_cast<void (*)()>(reinterpret_cast<void*>(GetProcAddress(asi, "ViceHookOnLoad")));
    check(onLoad != nullptr, "ViceHookOnLoad exportada");
    onLoad();
    if (mode == "late") {
        check(!*call<const char*>("testRow"), "sem linha enquanto o ViceHook não está pronto");
        call<void>("testSet", 1, 0);
        pump(1500);
        check(*call<const char*>("testRow") != 0, "a linha entra sozinha depois");
        return 1;
    }
    check(call<const char*>("testRow") == std::string("Sair do jogo"), "o texto da linha vem do VIceExit.ini, em UTF-8");
    onLoad();
    check(call<const char*>("testRow") == std::string("Sair do jogo"), "recarregar não põe duas linhas");

    check(!call<int>("testPick"), "a página do ViceHook não abre por cima");
    check(page() == "Sair do jogo?|O que você fez depois do último save será perdido.|Sair\nVoltar", "a pergunta, com os dois botões");
    check(call<uint32_t>("testLook") == 0x9E2894F1, "a página tem a aparência do jogo");
    call<uint64_t (*)(void*, uint32_t, const char*, const void*, uint8_t, uint32_t)>("testPush")(nullptr, 0, "", nullptr, 0, 0);
    check(call<uint32_t>("testLook") == 0, "uma página do próprio jogo não é mexida");
    call<void>("testPress", 1);
    pump(700);
    check(page().empty() && !g_askedAt, "um A logo de cara (o mesmo que escolheu a linha) não fecha o jogo");
    check(call<const char*>("testRow") == std::string("Sair do jogo"), "a linha continua no menu");

    call<int>("testPick");
    pump(600);
    call<void>("testPress", 2);
    pump(100);
    check(page().empty() && !g_askedAt, "Voltar não fecha o jogo");
    call<int>("testPick");
    check(page().empty(), "o botão que fechou a página não a abre de novo");
    pump(600);

    call<int>("testPick");
    check(!page().empty(), "dá para perguntar outra vez");
    pump(600);
    if (mode == "autosave") {
        call<void>("testSet", 1, 1);
        call<void>("testPress", 1);
        pump(1000);
        check(!g_askedAt, "espera o autosave terminar");
        call<void>("testSet", 1, 0);
    } else if (mode == "list") call<int>("testPick");  // o A chegou à lista, com a página na tela
    else call<void>("testPress", 1);
    pump(30000);
    return 98;  // não fechou
}

int main(int argc, char** argv) {
    if (argc > 1) return child(argv[1]);
    const struct { const char* mode; DWORD code; const char* what; } cases[] = {
        {"normal", 40, "Sair: a janela recebe o pedido de fechar"}, {"autosave", 40, "Sair durante o autosave"}, {"list", 40, "Sair quando o A chega à lista"},
        {"stubborn", 0, "jogo travado: encerrado à força, com código 0"}, {"nowindow", 0, "sem janela: encerrado, com código 0"}, {"late", 1, "ViceHook que demora"}};
    int bad = 0;
    char self[MAX_PATH];
    GetModuleFileNameA(nullptr, self, MAX_PATH);
    for (const auto& c : cases) {
        printf("== %s\n", c.what);
        fflush(stdout);
        std::string line = std::string("\"") + self + "\" " + c.mode;
        STARTUPINFOA si{sizeof(si)};
        PROCESS_INFORMATION pi;
        DWORD code = 97;
        if (CreateProcessA(nullptr, &line[0], nullptr, nullptr, TRUE, 0, nullptr, nullptr, &si, &pi)) WaitForSingleObject(pi.hProcess, 60000), GetExitCodeProcess(pi.hProcess, &code);
        if (code != c.code) bad++, printf("FAIL código %lu, esperado %lu\n", code, c.code);
    }
    printf(bad ? "%d caso(s) falharam\n" : "tudo certo\n", bad);
    return bad;
}
