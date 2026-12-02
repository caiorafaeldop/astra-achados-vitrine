#!/usr/bin/env node
/**
 * Script utilitário Astra Achados — adiciona um novo produto no topo de public/data/produtos.json
 * (auto-incrementando `numero`) e opcionalmente executa git add / commit / push.
 *
 * Exemplos:
 *   node scripts/adicionar-produto.mjs \
 *     --titulo "Carregador GaN 65W 3 Portas USB-C" \
 *     --categoria "Setup & Tech" \
 *     --preco "R$ 99,90" \
 *     --imagem "https://..." \
 *     --link "https://s.shopee.com.br/an_redir?..." \
 *     --loja "Shopee" \
 *     --destaque true \
 *     --push
 *
 *   # Também aceita --origin-link + env SHOPEE_AFFILIATE_ID para montar o an_redir automaticamente:
 *   SHOPEE_AFFILIATE_ID=12345 node scripts/adicionar-produto.mjs \
 *     --titulo "Fone Bluetooth ANC" \
 *     --categoria "Setup & Tech" \
 *     --preco "R$ 119,90" \
 *     --imagem "https://..." \
 *     --origin-link "https://shopee.com.br/..."
 *
 *   # Ou via JSON direto (ideal para automação do robô de vídeos):
 *   node scripts/adicionar-produto.mjs --json '{"titulo":"...","categoria":"Setup & Tech","preco":"R$ 79,90","imagem":"https://...","linkAfiliado":"https://...","loja":"Shopee","destaque":true}' --push
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT_DIR, 'public', 'data', 'produtos.json');

const VALID_CATEGORIES = new Set(['Setup & Tech', 'Casa Inteligente']);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function parseBool(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value === null) return fallback;
  const normalized = String(value).trim().toLowerCase();
  return ['true', '1', 'sim', 'yes', 'y'].includes(normalized);
}

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildShopeeAffiliateLink(originLink, numero) {
  const affiliateId = process.env.SHOPEE_AFFILIATE_ID;
  if (!affiliateId) {
    throw new Error('Defina a variável de ambiente SHOPEE_AFFILIATE_ID ou passe --link diretamente.');
  }
  const subId = `astra-${String(numero).padStart(2, '0')}`;
  return `https://s.shopee.com.br/an_redir?origin_link=${encodeURIComponent(originLink)}&affiliate_id=${encodeURIComponent(affiliateId)}&sub_id=${encodeURIComponent(subId)}`;
}

function printUsage() {
  console.log(`Uso:
  node scripts/adicionar-produto.mjs --titulo "..." --categoria "Setup & Tech" --preco "R$ 89,90" --imagem "https://..." --link "https://..." [--loja "Shopee"] [--destaque true] [--slug "..."] [--criado-em "YYYY-MM-DD"] [--dry-run] [--push]
  node scripts/adicionar-produto.mjs --json '{"titulo":"...", ...}' [--dry-run] [--push]`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || args.h) {
    printUsage();
    process.exit(0);
  }

  let input = {};
  if (args.json) {
    try {
      input = JSON.parse(args.json);
    } catch (err) {
      console.error('Erro: JSON inválido em --json:', err.message);
      process.exit(1);
    }
  }

  const produtos = fs.existsSync(DATA_PATH)
    ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
    : [];

  if (!Array.isArray(produtos)) {
    console.error('Erro: public/data/produtos.json não contém um array válido.');
    process.exit(1);
  }

  const maxNumero = produtos.reduce((max, item) => {
    const n = Number(item.numero);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  const numero = maxNumero + 1;

  const titulo = String(args.titulo || input.titulo || '').trim();
  const categoria = String(args.categoria || input.categoria || 'Setup & Tech').trim();
  const preco = String(args.preco || input.preco || '').trim();
  const imagem = String(args.imagem || input.imagem || '').trim();
  const loja = String(args.loja || input.loja || 'Shopee').trim();
  const destaque = parseBool(args.destaque ?? input.destaque, false);
  const criadoEm = String(args['criado-em'] || input.criadoEm || todayISO()).trim();
  const slug = String(args.slug || input.slug || slugify(titulo)).trim();

  let linkAfiliado = String(args.link || args.linkAfiliado || input.linkAfiliado || '').trim();
  const originLink = String(args['origin-link'] || input.originLink || '').trim();
  if (!linkAfiliado && originLink) {
    linkAfiliado = buildShopeeAffiliateLink(originLink, numero);
  }

  const missing = [];
  if (!titulo) missing.push('titulo');
  if (!preco) missing.push('preco');
  if (!imagem) missing.push('imagem');
  if (!linkAfiliado) missing.push('link / linkAfiliado');

  if (missing.length > 0) {
    console.error(`Erro: campos obrigatórios ausentes: ${missing.join(', ')}`);
    printUsage();
    process.exit(1);
  }

  if (!VALID_CATEGORIES.has(categoria)) {
    console.error(`Aviso: categoria "${categoria}" fora do padrão (${Array.from(VALID_CATEGORIES).join(' | ')}).`);
  }

  const novoProduto = {
    numero,
    slug,
    titulo,
    categoria,
    preco,
    imagem,
    linkAfiliado,
    loja,
    destaque,
    criadoEm,
  };

  const atualizados = [novoProduto, ...produtos];

  if (args['dry-run']) {
    console.log('[dry-run] Produto que seria inserido no topo:');
    console.log(JSON.stringify(novoProduto, null, 2));
    return;
  }

  fs.writeFileSync(DATA_PATH, `${JSON.stringify(atualizados, null, 2)}\n`, 'utf8');
  const numTag = `#${String(numero).padStart(2, '0')}`;
  console.log(`Produto ${numTag} adicionado em public/data/produtos.json (${titulo}).`);

  if (args.push) {
    const commitMsg = `feat(vitrine): adiciona achado ${numTag} - ${titulo}`;
    execFileSync('git', ['add', 'public/data/produtos.json'], { cwd: ROOT_DIR, stdio: 'inherit' });
    execFileSync('git', ['commit', '-m', commitMsg], { cwd: ROOT_DIR, stdio: 'inherit' });
    execFileSync('git', ['push'], { cwd: ROOT_DIR, stdio: 'inherit' });
    console.log(`Commit e push concluídos: ${commitMsg}`);
  }
}

main();
