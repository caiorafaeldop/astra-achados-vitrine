# Astra Achados — Vitrine Mobile-First

Vitrine estática ultrarrápida (HTML/CSS/JS puro) da marca **Astra Achados** (Tech, Setup & Casa Inteligente — Shopee + Mercado Livre), otimizada para tráfego mobile de TikTok e Instagram Bio.

## Recursos
- Busca instantânea por número do vídeo (`#01`, `01`, `4`) ou palavra-chave (sem acento obrigatório).
- Filtros rápidos: `Todos`, `Setup & Tech`, `Casa Inteligente`, `Destaques`.
- Suporte a link direto por número (`?q=01` ou `#01`).
- Fonte de dados automatizável em `public/data/produtos.json`.
- Script CLI `scripts/adicionar-produto.mjs` para o robô de vídeos inserir novos achados no topo e fazer `git push` automático.

## Schema de `public/data/produtos.json`
```json
[
  {
    "numero": 1,
    "slug": "luminaria-barra-led-monitor-anti-reflexo-usb",
    "titulo": "Luminária Barra LED de Monitor Anti-Reflexo com Dimmer USB",
    "categoria": "Setup & Tech",
    "preco": "R$ 89,90",
    "imagem": "https://...",
    "linkAfiliado": "https://s.shopee.com.br/an_redir?...",
    "loja": "Shopee",
    "destaque": true,
    "criadoEm": "2026-12-01"
  }
]
```

## Adicionar produto via robô/CLI
```bash
node scripts/adicionar-produto.mjs \
  --titulo "Carregador GaN 65W 3 Portas USB-C" \
  --categoria "Setup & Tech" \
  --preco "R$ 99,90" \
  --imagem "https://..." \
  --link "https://s.shopee.com.br/an_redir?..." \
  --loja "Shopee" \
  --destaque true \
  --push
```
