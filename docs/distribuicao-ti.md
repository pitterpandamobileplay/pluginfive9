# Distribuição pela TI

Como instalar o Vigía Five9 em todos os computadores da coordenação **sem o modo de desenvolvedor** e com **atualização automática**. Hoje (até a 0.9.0), cada coordenador carrega a pasta `vigia-five9` em `edge://extensions` e substitui os arquivos a cada versão.

## Antes de escolher: o pacote leva dados internos
O `config.js` do pacote é gerado a partir do `config.local.json` e leva:
- o e-mail que recebe os relatos do 📝;
- os acordos: nome do cliente e texto das campanhas e das filas;
- os limites de pausa e a opção da simulação da fase 2.

Por isso o pacote **não pode ir para uma loja pública**, nem como item oculto ou não listado: qualquer pessoa com o link baixaria esses dados.

| Opção | Atualiza sozinho | Dados do pacote | Requisitos |
|---|---|---|---|
| **A. `.crx` próprio + política** (recomendada) | sim | ficam na rede da empresa | computadores no domínio do Active Directory (ou Microsoft Entra **hybrid** join); um servidor web interno sem login |
| B. Edge Add-ons, item oculto | sim | **expostos** a quem tiver o link | revisão da Microsoft a cada versão; só viável sem dados no pacote (veja [Futuro](#futuro-configuração-por-política)) |
| C. Modo de desenvolvedor (atual) | não | ficam no computador | cada coordenador substitui a pasta e clica em ↻ |

## Opção A: `.crx` próprio com política do Edge
Baseado na documentação da Microsoft, [Self-host Microsoft Edge extensions](https://learn.microsoft.com/deployedge/microsoft-edge-manage-extensions-webstore).

### 1. Gerar o pacote e o `.crx` (quem mantém o Vigía)
1. Rodar `ferramentas\empacotar.ps1`. Ele gera a pasta `dist\vigia-five9\`.
2. No Edge: `edge://extensions` → **Modo de desarrollador** → **Empaquetar extensión**.
3. Em "Directorio raíz de la extensión", escolher `dist\vigia-five9`. **Na primeira vez**, deixar o campo da chave vazio.
4. O Edge cria, ao lado da pasta, `vigia-five9.crx` e `vigia-five9.pem`.

**O `.pem` é a chave da extensão.** Ele define o ID da extensão e é necessário em todas as versões seguintes. Sem ele, a próxima versão vira outra extensão, com outro ID, e a política precisa ser refeita.
- Guardar o `.pem` em lugar seguro da TI (cofre de senhas, por exemplo).
- **Nunca** no GitHub. O `.gitignore` já bloqueia `*.pem` e `*.crx`.

### 2. Descobrir o ID da extensão (uma vez)
Num computador de teste: arrastar o `.crx` para a página `edge://extensions` e anotar o campo **ID** (32 letras de `a` a `p`). O ID não muda enquanto o mesmo `.pem` for usado.

### 3. Publicar no servidor interno
Num endereço que os computadores alcancem **sem login**, de preferência HTTPS, por exemplo `https://intranet.empresa/vigia/`:
- `vigia-five9.crx`;
- `update.xml`:

```xml
<?xml version='1.0' encoding='UTF-8'?>
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='ID_DA_EXTENSAO'>
    <updatecheck codebase='https://intranet.empresa/vigia/vigia-five9.crx' version='0.9.0' />
  </app>
</gupdate>
```

O `version` do `update.xml` precisa ser **igual** ao `version` do `manifest.json` do `.crx`.

**Teste:** abra o endereço do `update.xml` num navegador de um computador da coordenação. Ele deve aparecer, e o link do `.crx` deve baixar o arquivo.

### 4. Política
Por GPO (modelos administrativos do Microsoft Edge) ou direto no registro.

**`ExtensionInstallForcelist`:** instala e impede que o usuário desinstale. Cada entrada é `ID;endereço do update.xml`:
```
HKLM\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallForcelist
    1 (REG_SZ) = ID_DA_EXTENSAO;https://intranet.empresa/vigia/update.xml
```

**Se as atualizações não chegarem**, a Microsoft indica completar com `ExtensionSettings`, usando `override_update_url` para que as atualizações também usem o endereço da política:
```json
{
  "ID_DA_EXTENSAO": {
    "installation_mode": "force_installed",
    "update_url": "https://intranet.empresa/vigia/update.xml",
    "override_update_url": true
  }
}
```

**Aplicar só aos coordenadores:** a política pode ir para o grupo de computadores ou de usuários da coordenação. Técnicos não precisam do Vigía.

**Chrome:** a política equivalente fica em `HKLM\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist`, no mesmo formato. Pela documentação do Chrome, extensões fora da Chrome Web Store também só são instaladas por política em computadores gerenciados: domínio, MDM ou Chrome Browser Cloud Management.

### 5. Conferir num computador da coordenação
1. `edge://policy` → **Volver a cargar directivas**. A política aparece sem erro.
2. `edge://extensions` → "Vigía Five9" aparece como instalada por la organización, sem modo de desenvolvedor.
3. Abrir a tela de supervisão do Five9: o painel aparece no canto inferior direito.
4. Se o coordenador já tinha a pasta carregada em modo de desenvolvedor, **remover essa cópia**, para não haver dois painéis.

### 6. Publicar uma versão nova
1. Quem mantém o Vigía sobe a versão em `extensao/manifest.json` e roda `empacotar.ps1`.
2. **Empaquetar extensión** de novo, agora informando o mesmo `vigia-five9.pem` no campo da chave.
3. Testar o `.crx` novo num computador de teste.
4. No servidor, substituir o `.crx` e atualizar o `version` do `update.xml`.
5. Os navegadores buscam a atualização sozinhos, em algumas horas. Para adiantar num computador: `edge://extensions` → **Actualizar**.

### O que a TI precisa confirmar
- [ ] Os computadores da coordenação estão no domínio do Active Directory ou em Microsoft Entra **hybrid** join. Segundo a Microsoft, só Entra join (sem hybrid) não instala extensões auto-hospedadas.
- [ ] Há um servidor web interno que os computadores alcançam sem login, também fora do escritório se a coordenação trabalhar remota (VPN?).
- [ ] Onde guardar o `.pem`, e quem pode gerar versões.
- [ ] As políticas atuais não bloqueiam a extensão: `ExtensionInstallBlocklist` com `*` exige incluir o ID em `ExtensionInstallAllowList`; `ExtensionInstallSources` pode precisar do endereço do servidor.
- [ ] O site do Five9 (`https://*.five9.com/`) não está em `runtime_blocked_hosts` do `ExtensionSettings`.
- [ ] Versão mínima: Edge ou Chrome 111 ou mais recente, porque o Vigía usa `"world": "MAIN"` nos content scripts.

## Futuro: configuração por política
Para usar uma loja (opção B) sem expor dados, a configuração precisaria sair do pacote e ser entregue pela TI. As extensões aceitam isso pelo armazenamento gerenciado (`chrome.storage.managed`, com um `managed_schema`), configurado por política.

Para o Vigía, isso exige:
- um script auxiliar no "mundo isolado", porque o `vigia.js` roda no contexto da página;
- passar a configuração para a página.

Fica registrado como possibilidade, sem data.

## Firefox
O Firefox só instala extensões **assinadas pela Mozilla**. Pode ser um envio "não listado" em addons.mozilla.org: a extensão não aparece na busca, mas o pacote passa pela Mozilla, com os mesmos cuidados da opção B. A instalação é pela política `ExtensionSettings` do `policies.json`, com `install_url` apontando para o `.xpi`.
