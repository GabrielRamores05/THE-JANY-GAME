/** DEV-016: personal-content transfer pack (laptop handover). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { AppContext } from '../../backend/src/context.ts';
import { TransferService, encrypt } from '../../backend/src/services/transferService.ts';
import { png } from './helpers.ts';
import { demoPackage } from '../../fixtures/demoProject.ts';

function tmp(prefix: string) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function setupSource() {
  const data = tmp('gq-src-');
  const priv = tmp('gq-src-private-');
  fs.mkdirSync(path.join(priv, 'jany'));
  fs.writeFileSync(path.join(priv, 'jany', 'notes.txt'), 'private note');
  const ctx = new AppContext(data);
  const p = ctx.projects.create({ title: 'Src', celebrantName: 'Test' });
  ctx.projects.addAsset(p.id, { filename: 'a.png', data: png() }, {});
  ctx.packages.import(demoPackage(), new Map());
  return { ctx, data, priv };
}

describe('transfer pack (DEV-016)', () => {
  it('moves DB, media and private/ to a fresh install, encrypted, with a safety backup', () => {
    const src = setupSource();
    const pack = new TransferService(src.ctx, src.priv).create('correct horse');
    expect(pack.filename).toMatch(/^giftquest-transfer-.*\.gqtransfer$/);
    const before = src.ctx.projects.list().length;
    src.ctx.close();

    const dst = new AppContext(tmp('gq-dst-'));
    const dstPriv = tmp('gq-dst-private-');
    dst.projects.create({ title: 'Will be replaced', celebrantName: 'X' });
    const svc = new TransferService(dst, dstPriv);
    expect(() => svc.apply(pack.data)).toThrow(/passphrase/i);
    expect(() => svc.apply(pack.data, 'wrong')).toThrow(/passphrase is wrong/i);
    const r = svc.apply(pack.data, 'correct horse');
    expect(r.privateFiles).toBe(1);
    expect(fs.readFileSync(path.join(dstPriv, 'jany', 'notes.txt'), 'utf8')).toBe('private note');
    const list = dst.projects.list();
    expect(list.length).toBe(before);
    expect(list.some((p) => p.title === 'Will be replaced')).toBe(false);
    const withAsset = list.map((p) => dst.projects.get(p.id)).find((p) => p.title === 'Src')!;
    expect(withAsset.assets).toHaveLength(1);
    expect(fs.statSync(dst.projects.assetFile(withAsset.id, withAsset.assets[0].id).path).size).toBeGreaterThan(0);
    expect(dst.backups.list().some((b) => b.name === r.safetyBackup.name)).toBe(true);
    dst.close();
  });

  it('rejects tampered files, unknown entries and path traversal', () => {
    const src = setupSource();
    const zip = unzipSync(new TransferService(src.ctx, src.priv).create().data);
    src.ctx.close();
    const dst = new AppContext(tmp('gq-dst2-'));
    const svc = new TransferService(dst, tmp('gq-dst2-private-'));

    const tampered = { ...zip, 'private/jany/notes.txt': strToU8('changed') };
    expect(() => svc.apply(zipSync(tampered))).toThrow(/Checksum/);
    const extra = { ...zip, 'private/evil.txt': strToU8('x') };
    expect(() => svc.apply(zipSync(extra))).toThrow(/not in manifest/);
    const trav = { ...zip, 'private/../../escape.txt': strToU8('x') };
    expect(() => svc.apply(zipSync(trav))).toThrow(/Unexpected entry/);
    expect(() => svc.apply(encrypt(strToU8('junk'), 'k'), 'k')).toThrow(/not a GIFTQUEST transfer/);
    expect(dst.projects.list()).toHaveLength(0); // nothing applied
    dst.close();
  });
});
