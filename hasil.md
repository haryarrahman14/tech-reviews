# Hasil: Cloudflare Code Mode vs MCP biasa

Pertanyaan: untuk tugas yang sama, mana yang lebih hemat token dan lebih cepat?

Jawaban singkat: Code Mode jauh lebih hemat dan cepat kalau tugasnya butuh banyak tool call. Untuk tugas satu tool call, MCP biasa sedikit lebih hemat.

## Yang diuji

- Satu MCP server toko palsu: 60 customer, 357 order, 20 product, 6 tools (`list_customers`, `get_customer`, `list_orders`, `get_order`, `list_products`, `get_product`). Datanya sama setiap run.
- **MCP biasa**: 6 tools itu langsung dikasih ke model.
- **Code Mode**: 6 tools yang sama dibungkus `codeMcpServer` dari `@cloudflare/codemode` 0.5.6. Model cuma lihat satu tool `code`, lalu menulis JavaScript yang memanggil tools itu.
- Agent: Claude Code 2.1.336 mode headless (`claude -p`), model `claude-sonnet-5-5`, tanpa built-in tools, tanpa setting, di folder kosong. Yang beda cuma MCP server-nya.
- Tiga tugas:
  - `simple`: email customer C017 (1 tool call cukup).
  - `multi`: total revenue order "paid" November 2026 dari customer di Bandung (12 customer).
  - `large`: total revenue yang sama untuk semua 5 kota (60 customer).
- Setiap tugas × mode dijalankan 5 kali, selang-seling plain/codemode. Jawaban dicek otomatis terhadap angka yang dihitung langsung dari data (`bench/answers.ts`).
- Mesin: MacBook Apple M1 Pro, macOS 26.6.2, Node 24.13.1. Tanggal run: 4 Desember 2026.

## Cara mengulang

```bash
cd 02-cloudflare-codemode
nvm use                                      # Node 24.13.1 (.nvmrc): Node 24 menjalankan file .ts langsung
npm install
NODE=$(command -v node) ./bench/bench.sh 5   # 30 run Claude Code, tulis bukti/raw/*.jsonl lalu bukti/summary.md
node bench/tool-definitions.ts               # tool definitions yang dilihat model di tiap mode
node bench/answers.ts                        # jawaban benar, dihitung tanpa LLM
```

Perintah persis per run (dari `bench/bench.sh`):

```bash
claude -p "<prompt>" --output-format stream-json --verbose --model sonnet \
  --mcp-config mcp-<plain|codemode>.json --strict-mcp-config --allowedTools mcp__store \
  --tools "" --setting-sources "" --disable-slash-commands --no-session-persistence
```

## Angka

Rata-rata dari 5 run, (min–max) dalam kurung. Input tokens = input + cache write + cache read, dijumlah dari semua request ke model.

| Tugas | Mode | Input tokens | Output tokens | Tool calls | Detik | Biaya USD | Benar |
|---|---|---|---|---|---|---|---|
| simple | MCP biasa | **8.850** (8.850–8.850) | 69 (69–69) | 1 | 2,1 (1,8–2,2) | 0,0072 | 5/5 |
| simple | Code Mode | 9.477 (9.477–9.477) | 85 (85–85) | 1 | 2,1 (1,9–2,2) | 0,0076 | 5/5 |
| multi | MCP biasa | 27.710 (27.705–27.718) | 1.129 (1.110–1.175) | 14 | 8,2 (7,8–8,7) | 0,0587 | 5/5 |
| multi | Code Mode | **26.358** (25.593–27.524) | **500** (405–727) | 2 | **5,1** (4,4–6,3) | **0,0382** | 5/5 |
| large | MCP biasa | 51.270 (51.267–51.272) | 4.814 (4.659–4.930) | 62 | 27,3 (26,5–27,9) | 0,1899 | 5/5 |
| large | Code Mode | **21.268** (18.154–27.530) | **627** (585–682) | 2 | **6,6** (6,2–6,9) | **0,0276** | 5/5 |

Tool definitions yang dikirim ke model setiap request: MCP biasa 6 tools = 1.515 karakter JSON, Code Mode 1 tool = 2.001 karakter (`bukti/tool-definitions.txt`).

## Temuan

1. Di tugas `large` (60 customer), Code Mode memakai 59% lebih sedikit input token (21.268 vs 51.270) dan 87% lebih sedikit output token (627 vs 4.814).
2. Di tugas `large`, Code Mode 4,1× lebih cepat (6,6 vs 27,3 detik) karena 62 tool call diganti 2 eksekusi kode.
3. Di tugas `multi` (12 customer), penghematan input token cuma 5% (26.358 vs 27.710), karena di kelima run panggilan kode pertama Code Mode mengembalikan seluruh data customer + product (14.004 karakter) untuk melihat bentuk datanya; output type tiap tool tertulis `unknown`.
4. Di tugas `simple`, Code Mode justru 7% lebih boros input token (9.477 vs 8.850) dengan waktu sama (2,1 detik), karena deskripsi tool `code` lebih panjang (2.001 vs 1.515 karakter).
5. Semua 30 run menjawab benar (5/5 di tiap baris), jadi penghematan Code Mode tidak dibayar dengan jawaban salah di tes ini.

## Yang tidak diuji atau tidak pasti

- Kode Code Mode di sini jalan di `node:vm` (executor custom yang ditunjukkan README codemode), bukan `DynamicWorkerExecutor` di Cloudflare Workers. Waktu eksekusi di Workers asli tidak diukur. `node:vm` juga bukan sandbox keamanan, dan timeout 30 detiknya cuma menghentikan kode sinkron (loop sesudah `await` tidak dihentikan). Di 30 run ini tidak terjadi: semua eksekusi kode selesai.
- Satu model saja (`claude-sonnet-5-5`) lewat Claude Code. Model lain, atau agent lain (AI SDK, dll), bisa beda hasilnya.
- Angka input token sudah termasuk system prompt Claude Code, sama di kedua mode (request pertama sudah sekitar 4.400–4.700 token sebelum ada hasil tool).
- Biaya USD dari Claude Code (`total_cost_usd`) ikut dipengaruhi prompt cache; run pertama tiap mode lebih mahal. Bandingkan token, bukan sen terakhir.
- Data dan tools buatan sendiri, cuma 6 tools. Server dengan puluhan tools (kasus yang diklaim Cloudflare paling untung) tidak diuji.
- Penghematan Code Mode bergantung pada apakah model perlu "mengintip" data dulu. Kalau tool punya output schema, temuan 3 bisa berubah; ini tidak diuji.
- Waktu diukur di jaringan dan beban API saat itu; rentang min–max ada di tabel.

## Bukti

- `bukti/raw/*.jsonl`: output mentah 30 run (setiap request, tool call, hasil tool, usage).
- `bukti/summary.md`: tabel yang dibuat `bench/summarize.ts` dari output mentah.
- `bukti/tool-definitions.txt`: tool yang dilihat model di tiap mode.
- `bukti/env.txt`, `bukti/bench-log.txt`: versi tools, mesin, log run.
- Kode: `02-cloudflare-codemode/` (TypeScript, dijalankan langsung oleh Node 24 tanpa build)
  - `server.ts`: MCP server, mode `plain` atau `codemode`. Code Mode dipasang di baris 11–13.
  - `store/data.ts`, `store/tools.ts`: data toko dan 6 tools MCP.
  - `codemode/node-vm-executor.ts`: executor `node:vm` yang menjalankan kode dari model.
  - `bench/bench.sh`, `bench/summarize.ts`, `bench/answers.ts`, `bench/tool-definitions.ts`: run, tabel, jawaban benar, tool definitions.
- Run 4 Desember memakai versi JavaScript kode yang sama (file `.mjs`, commit `6bcebd8`). Versi TypeScript ini menghasilkan tool definitions yang sama persis dengan `bukti/tool-definitions.txt`, jawaban benar yang sama, dan tabel yang sama dari data mentah.

## Sumber

- Cloudflare Blog, "Code Mode: the better way to use MCP": https://blog.cloudflare.com/code-mode/
- Cloudflare Agents docs, Codemode: https://developers.cloudflare.com/agents/api-reference/codemode/
- `@cloudflare/codemode` README (`codeMcpServer`, interface `Executor`, contoh Node VM executor): https://github.com/cloudflare/agents/blob/main/packages/codemode/README.md
- Docs Codemode di repo agents: https://github.com/cloudflare/agents/blob/main/docs/agents/codemode.md
- Contoh `codemode-mcp`: https://github.com/cloudflare/agents/tree/main/examples/codemode-mcp
- Claude Code headless (`claude -p`, `--output-format`): https://code.claude.com/docs/en/headless
- MCP spec, tools: https://modelcontextprotocol.io/specification/2025-06-18/server/tools
