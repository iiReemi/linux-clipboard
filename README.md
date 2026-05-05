# Linux Clipboard

Gerenciador de histórico da área de transferência para Linux, construído com Electron.

![Linux Clipboard](icon.png)

## Sobre

O Linux Clipboard monitora a área de transferência do sistema em tempo real e mantém um histórico de tudo que você copia (textos e imagens), permitindo acesso rápido a itens anteriores.

## Funcionalidades

- **Monitoramento em tempo real** — detecta automaticamente textos e imagens copiados
- **Histórico persistente** — os itens são salvos em disco e sobrevivem ao reinício da aplicação
- **Fixar itens** — marque itens importantes para que não sejam removidos pelo limite do histórico
- **Copiar com um clique** — clique em qualquer item do histórico para copiá-lo novamente
- **Detecção de duplicatas** — itens repetidos são movidos para o topo ao invés de duplicados
- **Atalho global configurável** — mostre/oculte a janela com um atalho de teclado (padrão: `Ctrl+CapsLock`)
- **Sempre visível** — janela fica sempre no topo para acesso rápido
- **Iniciar com o sistema** — opção para abrir automaticamente no login
- **Limite configurável** — defina quantos itens manter no histórico (5 a 500)
- **Suporte a imagens** — copia e exibe imagens da área de transferência
- **Interface escura** — tema dark nativo

## Instalação

### Pré-requisitos

- Node.js 18+
- npm

### Desenvolvimento

```bash
# Instalar dependências
npm install

# Iniciar a aplicação
npm start
```

### Build

```bash
# Gerar pacotes .deb e .snap para Linux
npm run build:linux
```

Os pacotes serão gerados na pasta `dist/`.

## Uso

1. Inicie a aplicação
2. Copie qualquer texto ou imagem normalmente (`Ctrl+C`)
3. O item aparece automaticamente no histórico
4. Clique em um item para copiá-lo novamente para a área de transferência
5. Use `Ctrl+CapsLock` para mostrar/ocultar a janela

### Ações nos itens

| Ação | Descrição |
|------|-----------|
| Clique no item | Copia o conteúdo para a área de transferência |
| Botão de pin 📌 | Fixa o item (não será removido pelo limite) |
| Botão X | Remove o item do histórico |
| Botão "Limpar" | Remove todos os itens |

### Configurações

Acesse as configurações pelo ícone de engrenagem no canto superior direito:

- **Atalho global** — clique no campo e pressione a combinação desejada
- **Iniciar com o sistema** — ativa/desativa o autostart
- **Limite do histórico** — quantidade máxima de itens salvos

## Arquitetura

```
├── main.js              # Processo principal (monitoramento do clipboard, IPC)
├── preload.js           # Bridge segura entre main e renderer
├── renderer.js          # Interface do usuário (DOM)
├── index.html           # Markup da aplicação
├── styles.css           # Estilos (tema dark)
├── storage-manager.js   # Persistência (histórico e configurações em JSON)
├── window-manager.js    # Gerenciamento de janela (posição, visibilidade)
└── shortcuts-manager.js # Atalhos globais de teclado
```

## Tecnologias

- [Electron](https://www.electronjs.org/) — framework para apps desktop multiplataforma
- JavaScript vanilla — sem frameworks de UI
- APIs nativas do Electron: `clipboard`, `globalShortcut`, `ipcMain/ipcRenderer`, `contextBridge`

## Licença

ISC
