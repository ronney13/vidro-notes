# Vidro Notes

Bloco de notas para desktop com visual **liquid glass** e **ditado por voz offline em português**.
Feito para Windows 11 e Linux (Ubuntu, Linux Mint e outras distribuições).

Repositório oficial: **https://github.com/ronney13/vidro-notes**

![Electron](https://img.shields.io/badge/Electron-45-2b2b3c)
![Windows](https://img.shields.io/badge/Windows-11-0078d4)
![Linux](https://img.shields.io/badge/Linux-Ubuntu%20%7C%20Mint-f4a728)

## Destaques

- **Liquid glass**: camadas translúcidas, reflexos que seguem o cursor, aurora animada e tipografia calma.
- **Ditado por voz**: fale e o texto aparece no editor em tempo real, com onda de áudio reagindo ao microfone.
- **100% offline**: o reconhecimento usa o modelo Vosk local; nenhum áudio sai do computador.
- **Notas locais**: salvamento automático, busca instantânea, importação e exportação `.txt`/`.md`.
- **Corretor ortográfico em português**: revisão offline do texto (inclusive o ditado) com sugestões em um clique e dicionário pessoal.
- **Dois temas**: escuro e claro (ou siga o sistema), com tamanho de texto ajustável.
- **Janela própria**: barra de título customizada, arrastar, minimizar, maximizar e fechar.

## Instaladores

Os arquivos finais ficam na pasta `dist/`:

| Sistema | Arquivo | Formato |
| --- | --- | --- |
| Windows 11 | `Vidro-Notes-1.1.0-x64-Setup.exe` | Instalador NSIS (com atualização) |
| Windows 11 | `Vidro-Notes-1.1.0-x64.msi` | Pacote MSI |
| Qualquer Linux | `Vidro-Notes-1.1.0.AppImage` | AppImage portátil (com atualização) |
| Ubuntu / Linux Mint / Debian | `vidro-notes_1.1.0_amd64.deb` | pacote `.deb` |
| Fedora / openSUSE | `vidro-notes-1.1.0.x86_64.rpm` | pacote `.rpm` |
| Arch / Manjaro | `vidro-notes-1.1.0.pacman` | pacote `.pacman` |

As versões publicadas também ficam em
[GitHub Releases](https://github.com/ronney13/vidro-notes/releases).

### Como instalar

**Windows 11** — execute o `.exe` (instalação guiada, permite escolher a pasta) ou o `.msi`.
Como os instaladores não têm assinatura de código, o SmartScreen pode avisar: clique em *Mais informações → Executar assim mesmo*.

**Linux**

```bash
# AppImage (qualquer distro)
chmod +x "Vidro Notes-1.0.0.AppImage"
./"Vidro Notes-1.0.0.AppImage"
# Se aparecer erro de FUSE (comum no Ubuntu 24.04):
#   sudo apt install libfuse2
#   ou ./"Vidro Notes-1.0.0.AppImage" --appimage-extract-and-run

# Ubuntu / Linux Mint / Debian
sudo apt install ./vidro-notes_1.0.0_amd64.deb

# Fedora / openSUSE
sudo dnf install ./vidro-notes-1.0.0.x86_64.rpm

# Arch / Manjaro
sudo pacman -U ./vidro-notes-1.0.0.pacman
```

O corretor interno funciona sem dependências. Para os sublinhados nativos do sistema no Linux,
instale também o dicionário Hunspell: `sudo apt install hunspell-pt-br` (Ubuntu/Mint) ou o
pacote equivalente da sua distro. No Windows, os sublinhados nativos usam o corretor do sistema.

## Ditado por voz

Clique no microfone no canto do editor (ou use **Ctrl + Shift + V**) e comece a falar.
Na primeira vez, o modelo leva alguns segundos para carregar; depois ele fica em memória.

| Você diz | O que acontece |
| --- | --- |
| `nova linha` | quebra a linha |
| `novo parágrafo` | duas quebras de linha |
| `ponto final` / `ponto` | insere `.` |
| `vírgula` | insere `,` |
| `ponto de interrogação` | insere `?` |
| `ponto de exclamação` | insere `!` |
| `dois pontos` | insere `:` |
| `travessão` | insere `—` |

Os comandos funcionam no meio da frase: “reunião amanhã nova linha levar os slides ponto final”
vira duas linhas com pontuação. Palavras soltas como “ponto” só viram comando quando faladas
sozinhas, para não estragar o texto normal.

O reconhecimento usa o modelo `vosk-model-small-pt-0.3` (Vosk / Alpha Cephei, Apache-2.0),
embutido no aplicativo (~31 MB). Ele é pequeno e rápido, mas pode confundir palavras parecidas.
Para isso existe a camada de **correções de ditado** (Ajustes → Voz): cada linha
`ouvido = escrito` substitui automaticamente o que o modelo errou, por exemplo
`norte = Notes` ou `vós = voz`. As regras valem para palavras ou frases inteiras,
sem diferenciar maiúsculas de minúsculas.

O modelo não adiciona pontuação sozinho; use os comandos de voz ou o campo de correções.
O texto final continua editável normalmente.

## Atualizações

O botão **Atualizar** na barra lateral verifica o GitHub Releases, baixa a nova versão e instala
quando você quiser (nada é baixado sem você pedir). No Windows (NSIS) e no AppImage a atualização
é automática; nos pacotes `.deb`, `.rpm` e `.pacman`, use o gerenciador de pacotes ou o link do GitHub.

## Roadmap

- Android: planejado para uma próxima versão.

## Corretor ortográfico

O botão **abc** no editor revisa a nota com o dicionário Hunspell VERO de português (Brasil),
totalmente offline. Cada palavra suspeita aparece com sugestões: clique na correta para
corrigir todas as ocorrências, ou em **Ignorar** para adicionar a palavra ao dicionário pessoal.
O corretor revisa também o texto produzido pelo ditado por voz.

Dicionário: VERO 3.2 (Raimundo Santos Moura), LGPLv3/MPL, via
[LibreOffice Dictionaries](https://github.com/LibreOffice/dictionaries/tree/master/pt_BR).

## Atalhos

| Atalho | Ação |
| --- | --- |
| `Ctrl + N` | nova nota |
| `Ctrl + Shift + V` | iniciar / parar o ditado |
| `Ctrl + F` | buscar notas |
| `Ctrl + S` | salvar agora |
| `Esc` | fechar modal / parar o ditado |

## Onde ficam suas notas

- **Windows**: `%APPDATA%\Vidro Notes\`
- **Linux**: `~/.config/Vidro Notes/`

Arquivos: `notes.json` (notas) e `settings.json` (tema, tamanho do texto, última nota aberta).
Use **Ajustes → Suas notas → Abrir pasta** para acessá-los. Para levar seu conteúdo embora,
use o botão de exportar no editor.

## Desenvolvimento

```bash
npm install
npm run dev        # gera o renderer e abre o Electron
npm test           # testa os comandos de voz e o espaçamento do ditado
```

Estrutura:

```
electron/           processo principal + preload
src/                interface (HTML, CSS, JS)
  js/app.js         notas, editor, atalhos, integração
  js/voice.js       ditado com vosk-browser (WASM)
scripts/            ícones e builds
resources/          modelo de voz (tar.gz)
renderer-dist/      build do Vite (gerado)
dist/               instaladores (gerado)
```

### Gerar os instaladores

```bash
# Windows (NSIS .exe + MSI) - usa staging em caminho ASCII
npm run dist:win

# Linux (rodando no próprio Linux)
npm run dist:linux
```

Em Windows com WSL, o script abaixo instala Node no WSL, compila e devolve
AppImage, deb, rpm e pacman para `dist/`:

```powershell
wsl -d LuzBuild -- bash "/mnt/c/.../vidro-notes/scripts/build-linux-wsl.sh"
```

O electron-builder baixa NSIS, WiX e as ferramentas Linux automaticamente na
primeira execução.

## Privacidade

O aplicativo não faz chamadas de rede em tempo de execução: notas e áudio ficam na sua
máquina. As únicas conexões acontecem durante o build (download de dependências).

## Licença

Código do aplicativo: MIT (veja `LICENSE`).
Modelo de voz: Apache-2.0, distribuído pelo [Vosk / Alpha Cephei](https://alphacephei.com/vosk/models).
