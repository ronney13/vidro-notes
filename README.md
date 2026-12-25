# Vidro Notes

Bloco de notas para desktop com visual **liquid glass** e **ditado por voz offline em português**.
Feito para Windows 11 e Linux (Ubuntu, Linux Mint e outras distribuições).

Repositório oficial: **https://github.com/ronney13/vidro-notes**

![Electron](https://img.shields.io/badge/Electron-45-2b2b3c)
![Windows](https://img.shields.io/badge/Windows-11-0078d4)
![Linux](https://img.shields.io/badge/Linux-Ubuntu%20%7C%20Mint-f4a728)

## Destaques
- **Fixar e ordenar notas**: prenda notas importantes no topo e alterne entre recentes, antigas ou A-Z.
- **Busca rápida (Ctrl+P)**: encontre e abra qualquer nota sem tirar a mão do teclado.
- **Modo foco / tela cheia**: esconda a lateral e use F11 para escrever sem distrações.
- **Ler em voz alta**: o app lê a nota usando a voz do sistema (pt-BR quando disponível).
- **Backup automático**: cópias de segurança locais e restauração em Ajustes.
- **Exportar em PDF**: gere um PDF bonito da nota com um clique.
- **Etiquetas**: marque notas por assunto e encontre por tag na busca.
- **IA embutida no app**: modelo local leve, baixado sob demanda (sem aumentar o instalador); também suporta Ollama/LM Studio e API online.

- **Liquid glass**: camadas translúcidas, reflexos que seguem o cursor, aurora animada e tipografia calma.
- **Ditado por voz**: fale e o texto aparece no editor em tempo real, com onda de áudio reagindo ao microfone.
- **Gravador integrado**: o áudio do ditado é salvo e anexado à nota, com player para ouvir e excluir.
- **Local por padrão, online opcional**: o reconhecimento offline usa o modelo Vosk local (nenhum áudio sai do computador); se preferir, dá para ditar pela nuvem (Web Speech API, pt-BR).
- **Notas locais**: salvamento automático, busca instantânea, importação e exportação `.txt`/`.md`.
- **Corretor ortográfico em português**: revisão offline do texto (inclusive o ditado) com sugestões em um clique e dicionário pessoal.
- **Assistente de IA**: resumir, corrigir, continuar, traduzir, gerar título e perguntar sobre a nota, com provedor local (Ollama/LM Studio) ou online (API compatível com OpenAI).
- **Dois temas**: escuro e claro (ou siga o sistema), com tamanho de texto ajustável.
- **Janela própria**: barra de título customizada, arrastar, minimizar, maximizar e fechar.

## Instaladores

Os arquivos finais ficam na pasta `dist/`:

| Sistema | Arquivo | Formato |
| --- | --- | --- |
| Windows 11 | `Vidro-Notes-1.3.0-x64-Setup.exe` | Instalador NSIS (com atualização) |
| Windows 11 | `Vidro-Notes-1.3.0-x64.msi` | Pacote MSI |
| Qualquer Linux | `Vidro-Notes-1.3.0.AppImage` | AppImage portátil (com atualização) |
| Ubuntu / Linux Mint / Debian | `vidro-notes_1.3.0_amd64.deb` | pacote `.deb` |
| Fedora / openSUSE | `vidro-notes-1.3.0.x86_64.rpm` | pacote `.rpm` |
| Arch / Manjaro | `vidro-notes-1.3.0.pacman` | pacote `.pacman` |

As versões publicadas também ficam em
[GitHub Releases](https://github.com/ronney13/vidro-notes/releases).

### Como instalar

**Windows 11** — execute o `.exe` (instalação guiada, permite escolher a pasta) ou o `.msi`.
Como os instaladores não têm assinatura de código, o SmartScreen pode avisar: clique em *Mais informações → Executar assim mesmo*.

**Linux**

```bash
# AppImage (qualquer distro)
chmod +x "Vidro Notes-1.3.0.AppImage"
./"Vidro Notes-1.3.0.AppImage"
# Se aparecer erro de FUSE (comum no Ubuntu 24.04):
#   sudo apt install libfuse2
#   ou ./"Vidro Notes-1.3.0.AppImage" --appimage-extract-and-run

# Ubuntu / Linux Mint / Debian
sudo apt install ./vidro-notes_1.3.0_amd64.deb

# Fedora / openSUSE
sudo dnf install ./vidro-notes-1.3.0.x86_64.rpm

# Arch / Manjaro
sudo pacman -U ./vidro-notes-1.3.0.pacman
```

O corretor interno funciona sem dependências. Para os sublinhados nativos do sistema no Linux,
instale também o dicionário Hunspell: `sudo apt install hunspell-pt-br` (Ubuntu/Mint) ou o
pacote equivalente da sua distro. No Windows, os sublinhados nativos usam o corretor do sistema.

## Ditado por voz

Clique no microfone no canto do editor (ou use **Ctrl + Shift + V**) e comece a falar.
Na primeira vez, o modelo leva alguns segundos para carregar; depois ele fica em memória.

Enquanto você dita, o app também **grava o áudio**. Ao parar, a gravação é anexada à nota
com um player para ouvir ou excluir. Os arquivos ficam em `recordings/` na pasta de dados do
app e podem ser desativados em **Ajustes → Voz → Guardar o áudio do ditado**.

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

Em **Ajustes → Voz** dá para escolher o motor de ditado:

- **Local** (padrão): reconhecimento offline com o modelo `vosk-model-small-pt-0.3`
  (Vosk / Alpha Cephei, Apache-2.0, ~31 MB embutido). Nenhum áudio sai do computador.
  Uma gramática pessoal sempre ativa enviesa o reconhecedor para o seu vocabulário:
  palavras das suas notas, palavras pessoais e o lado direito das correções ganham peso,
  e o texto parcial é finalizado automaticamente nas pausas, sem o atraso crescente
  de falas longas.
- **Online**: reconhecimento na nuvem pela Web Speech API (pt-BR), para quem prefere
  mais precisão — ele exige internet, já pontua o texto e envia o áudio ao serviço
  de voz do sistema. Se o serviço estiver indisponível, o app avisa e sugere o modo Local.

Nos dois modos vale a camada de **correções de ditado** (Ajustes → Voz): cada linha
`ouvido = escrito` substitui automaticamente o que foi ouvido errado, por exemplo
`norte = Notes` ou `vós = voz`. As regras valem para palavras ou frases inteiras,
sem diferenciar maiúsculas de minúsculas, já nos resultados provisórios enquanto você fala.

No modo Local o modelo não adiciona pontuação sozinho; use os comandos de voz ou o campo de correções.
O texto final continua editável normalmente.

## Assistente de IA

O botão de brilho no editor abre o assistente. Ele usa a nota aberta como contexto para **resumir**,
**corrigir e melhorar**, **continuar** o texto, **traduzir**, sugerir um **título** e responder
perguntas. A resposta pode ser copiada, inserida no cursor ou usada para substituir a nota
(com `Ctrl + Z` para desfazer).

Configure em **Ajustes > Inteligência artificial**:

- **Embutida (recomendado para começar)** - roda direto no app, no seu PC. O modelo leve
  (Qwen2.5 0.5B, ~470 MB) é baixado sob demanda na primeira vez; nada é enviado para fora. É um modelo compacto, ideal para tarefas rápidas; para resultados mais fortes, use o modo Local ou Online.
- **Local (Ollama / LM Studio)** - usa um modelo já instalado no seu PC. Exemplo com Ollama:
  `ollama pull qwen2.5:1.5b` e endpoint `http://127.0.0.1:11434/v1`.
- **Online** - qualquer API compatível com OpenAI (OpenAI, Groq, Together, OpenRouter...),
  com endpoint, chave e modelo.

Nada é enviado sem você pedir uma ação. No modo embutido/local, o texto não sai do computador.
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
| Ctrl + N | Nova nota |
| Ctrl + S | Salvar agora |
| Ctrl + F | Buscar notas |
| Ctrl + P | Busca rápida de notas |
| Ctrl + Shift + F | Modo foco |
| F11 | Tela cheia |
| Ctrl + Shift + V | Começar/parar ditado |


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
  js/voice.js       ditado local com vosk-browser (WASM)
  js/voice-online.js ditado online (Web Speech API)
  js/vocabulary.mjs gramática pessoal do Vosk (notas + correções)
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

Notas, áudio e o modelo de voz ficam na sua máquina. O app só acessa a rede se você pedir:
para verificar/baixar atualizações (GitHub) ou para usar a IA online (o texto da nota é
enviado ao provedor que você configurar). No modo de IA embutida ou local, nada sai do computador.

## Licença

Código do aplicativo: MIT (veja `LICENSE`).
Modelo de voz: Apache-2.0, distribuído pelo [Vosk / Alpha Cephei](https://alphacephei.com/vosk/models).




