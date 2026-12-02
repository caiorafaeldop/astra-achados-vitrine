#!/usr/bin/env node
/**
 * Script utilitário Astra Achados — adiciona ou atualiza um produto no topo de public/data/produtos.json
 * e opcionalmente executa git add / commit / push.
 *
 * Totalmente compatível com o robô (ferramentas/astra-achados/lib/publicar.mjs):
 *   node scripts/adicionar-produto.mjs \
 *     --numero 1 \
 *     --nome "Barra de Luz LED para Monitor (Light Bar)" \
 *     --categoria "Setup & Tech" \
 *     --preco "R$ 89 a R$ 149" \
 *     --link "https://s.shopee.com.br/an_redir?..." \
 *     --imagem "https://..." \
 *     --descricao "..."
 *
 * Também aceita --titulo (alias de --nome), --loja, --destaque, --slug, --criado-em,
 * --origin-link (com env SHOPEE_AFFILIATE_ID), --json, --push, --no-push e --dry-run.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT_DIR, 'public', 'data', 'produtos.json');
const FALLBACK_IMAGE = './public/assets/astra-achados-logo.jpg';

const VALID_CATEGORIES = new Set(['Casa & Cozinha', 'Beleza & Moda', 'Tech & Úteis', 'Setup & Tech', 'Casa Inteligente']);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const eqIdx = token.indexOf('=');
    if (eqIdx > 2) {
      args[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      continue;
    }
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

function inferStore(link, explicitStore) {
  if (explicitStore) return explicitStore;
  const lower = String(link || '').toLowerCase();
  if (lower.includes('mercadolivre') || lower.includes('meli')) return 'Mercado Livre';
  return 'Shopee';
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
  node scripts/adicionar-produto.mjs --titulo "..." --categoria "Setup & Tech" --preco "R$ 89,90" --imagem "https://..." --link "https://..." [--numero N] [--loja "Shopee"] [--destaque true] [--push] [--no-push] [--dry-run]
  node scripts/adicionar-produto.mjs --numero 1 --nome "..." --categoria "Setup & Tech" --preco "R$ 89 a R$ 149" --link "https://..." [--imagem "https://..."] [--descricao "..."]
  node scripts/adicionar-produto.mjs --json '{"titulo":"...", ...}' [--push] [--dry-run]`);
}

function gitPublish(numTag, titulo) {
  execFileSync('git', ['add', 'public/data/produtos.json'], { cwd: ROOT_DIR, stdio: 'inherit' });
  try {
    execFileSync('git', ['diff', '--cached', '--quiet'], { cwd: ROOT_DIR, stdio: 'ignore' });
    console.log('Nenhuma alteração pendente em public/data/produtos.json para commit.');
    return;
  } catch {
    // Há alterações staged — segue para commit e push
  }
  const commitMsg = `feat(vitrine): atualiza achado ${numTag} - ${titulo}`;
  execFileSync('git', ['commit', '-m', commitMsg], { cwd: ROOT_DIR, stdio: 'inherit' });
  execFileSync('git', ['push'], { cwd: ROOT_DIR, stdio: 'inherit' });
  console.log(`Commit e push concluídos: ${commitMsg}`);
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

  const explicitNumero = Number.parseInt(args.numero ?? input.numero, 10);
  const numero = Number.isFinite(explicitNumero) && explicitNumero > 0 ? explicitNumero : maxNumero + 1;

  const titulo = String(args.titulo || args.nome || input.titulo || input.nome || '').trim();
  const categoria = String(args.categoria || input.categoria || 'Setup & Tech').trim();
  const preco = String(args.preco || input.preco || 'Ver oferta').trim();
  const imagem = String(args.imagem || args.imagemUrl || input.imagem || input.imagemUrl || '').trim() || FALLBACK_IMAGE;
  const criadoEm = String(args['criado-em'] || input.criadoEm || todayISO()).trim().slice(0, 10);
  const slug = String(args.slug || input.slug || slugify(titulo)).trim();

  let linkAfiliado = String(args.link || args.linkAfiliado || input.linkAfiliado || '').trim();
  const originLink = String(args['origin-link'] || input.originLink || '').trim();
  if (!linkAfiliado && originLink) {
    linkAfiliado = buildShopeeAffiliateLink(originLink, numero);
  }

  const loja = inferStore(linkAfiliado, String(args.loja || input.loja || '').trim());
  const destaque = parseBool(args.destaque ?? input.destaque, true);

  const missing = [];
  if (!titulo) missing.push('titulo / nome');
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

  // Upsert por `numero` (se já existe, substitui sem duplicar) e ordena mais recente primeiro
  const semDuplicata = produtos.filter((p) => Number(p.numero) !== numero);
  const atualizados = [novoProduto, ...semDuplicata].sort((a, b) => Number(b.numero) - Number(a.numero));

  if (args['dry-run']) {
    console.log('[dry-run] Produto que seria gravado em public/data/produtos.json:');
    console.log(JSON.stringify(novoProduto, null, 2));
    return;
  }

  fs.writeFileSync(DATA_PATH, `${JSON.stringify(atualizados, null, 2)}\n`, 'utf8');
  const numTag = `#${String(numero).padStart(2, '0')}`;
  console.log(`Produto ${numTag} salvo em public/data/produtos.json (${titulo}).`);

  // Faz push quando --push é passado OU quando chamado pelo robô (--nome + --numero), exceto se --no-push
  const chamadoPeloRobo = Boolean(args.nome && args.numero);
  const deveFazerPush = !args['no-push'] && (Boolean(args.push) || chamadoPeloRobo);
  if (deveFazerPush) {
    gitPublish(numTag, titulo);
  }
}

main();
