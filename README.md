<div align="center">

<img src="docs/logo.svg" width="88" alt="3aqdak logo">

# عقدك · 3aqdak

**Read your contract before you sign it.**

Photograph or Upload a contract. 3aqdak splits it into clauses, explains each one in plain Arabic or English,
colours it by how much attention it needs, and shows the Jordanian law article behind every judgement.

![Next.js 16](https://img.shields.io/badge/Next.js-16-16212e?logo=nextdotjs)
![Qwen3-4B](https://img.shields.io/badge/model-Qwen3--4B--Instruct-17365a)
![llama.cpp](https://img.shields.io/badge/runs%20on-CPU%20(llama.cpp)-7eede0?labelColor=17365a)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)
![Replit](https://img.shields.io/badge/deploy-Replit%20Reserved%20VM-f26207?logo=replit&logoColor=white)

<sub>Smart Legislation Hackathon · Domain 04, Smart Contracts · Problem 11 · Team The Devs</sub>

</div>

<p align="center">
  <img src="docs/screenshots/landing.png" alt="Landing page: a contract sheet with highlighted clauses and margin notes" width="100%">
</p>

## Why

Most people in Jordan sign rental, employment and purchase contracts without reading them closely, and few can afford a
lawyer for a one-year lease. Penalty clauses, silent auto-renewals and waivers of legal rights go unnoticed until they
cost money. 3aqdak gives a first read in minutes and always says which law it relied on, so the user knows what to ask
about and where to look.

It is careful about what it does not know: a clause it cannot read, or cannot tie to a law article it was given, is
marked **not assessed**, never "safe".

## What it does

| | |
|---|---|
| **Reads** | Phone photos or PDF pages. A vision model reads the text; nothing else is sent to the cloud. |
| **Splits** | Deterministic clause segmentation (Arabic and English headers, ordinal words, Arabic-Indic numerals). |
| **Explains** | A local Qwen3-4B model explains each clause in the reader's language and rates it: look closely, needs checking, ordinary, or not assessed. |
| **Cites** | Every rating must cite at least one of the law articles retrieved for that clause, or it is dropped to "not assessed". Each citation opens the full article. |
| **Answers** | Ask questions about the contract; answers cite clauses `[C5]` and articles, and invented references are removed. |
| **Remembers** | Save reviews to your account, add an end date, and get a reminder badge when a contract ends within 30 days. |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/review.png" alt="A finished review: highlighted clauses and the explanation with cited articles"></td>
    <td width="50%"><img src="docs/screenshots/upload.png" alt="Upload page"></td>
  </tr>
  <tr>
    <td align="center"><sub>A finished review, with the cited Civil Code articles</sub></td>
    <td align="center"><sub>Upload photos or a PDF, or try the sample rental contract</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/contracts.png" alt="Saved contracts with end-date reminders"></td>
    <td width="50%"><img src="docs/screenshots/law.png" alt="A law article page with its source"></td>
  </tr>
  <tr>
    <td align="center"><sub>Saved contracts and end-date reminders</sub></td>
    <td align="center"><sub>Every article shows its source and collection date</sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
  A[Page photos / PDF] --> B[Vision model<br/>reads text only]
  B --> C[Clause segmentation<br/>lib/segment.ts]
  C --> D[BM25 + concept pins<br/>over 1,638 articles]
  D --> E[Qwen3-4B-Instruct<br/>llama.cpp on CPU]
  E --> F{Cites an article<br/>it was given?}
  F -- yes --> G[Rated clause]
  F -- no --> H[Not assessed]
```

- **Contract type first.** Labour, rental and consumer contracts are detected from their wording, and retrieval is
  limited to that law plus the Civil Code, so a rental clause is never judged by the Labour Law.
- **Structured output.** The model answers in a fixed JSON schema (kind, explanation, citations, risk, concern), so a
  small model stays on task.
- **One model call at a time.** CPU inference is serialised behind a lock; jobs are reused for 45 minutes and rate
  limited per user.

| Part | File |
|---|---|
| Law corpus and provenance | `corpus/laws.json`, built by `scripts/build-corpus.py` from `corpus/raw/` |
| Retrieval (Arabic normalisation, light stemming, BM25) | `lib/laws.ts` |
| Clause segmentation | `lib/segment.ts` |
| Review jobs (read → split → assess) | `lib/review.ts` |
| Questions, citation checking, reply language | `lib/ask.ts` |
| Model client (local and vision) | `lib/llm.ts` |
| Accounts, saved reviews, end dates | `lib/db.ts` |
| Replit start-up (downloads and supervises the model) | `scripts/start.sh` |

## The law corpus

| Law | Articles | Source |
|---|---|---|
| Civil Code No. 43 of 1976 | 1,447 of 1,449 (871 and 885 are missing from the source) | WIPO Lex |
| Labour Law No. 8 of 1996, amended to 2023 | 142 | Ministry of Interior |
| Landlords and Tenants Law No. 11 of 1994, consolidated | 22 | jordan-lawyer.com (unofficial) |
| Consumer Protection Law No. 7 of 2017 | 27 | jordanianlaw.com (unofficial; the ministry PDF's text layer is corrupt) |

Each article page (`/law/<id>`) shows its source, the date it was collected, and a reminder that the text may not be
the version in force. To add a law, put the file in `corpus/raw/`, add an entry and a parser call in
`scripts/build-corpus.py`, and run `npm run corpus`.

## Run it locally

You need Node.js 22.18 or newer and a PostgreSQL database.

```bash
git clone <this repo> && cd 3aqdak
npm install
cp .env.example .env.local    # fill in DATABASE_URL and OPENAI_API_KEY
npm test                      # segmentation, citation rules, retrieval
```

Then pick one:

```bash
# A. Same as production: downloads llama.cpp and the 2.5 GB model, then starts everything
bash scripts/start.sh

# B. Use Ollama for both models (fastest with a GPU)
ollama pull qwen3:4b-instruct && ollama pull qwen2.5vl:3b
LLM_BASE_URL=http://localhost:11434/v1 LLM_MODEL=qwen3:4b-instruct \
VISION_BASE_URL=http://localhost:11434/v1 VISION_MODEL=qwen2.5vl:3b VISION_API_KEY=x \
npm run dev
```

Open <http://localhost:3000>, create an account, and press **Try it on a sample rental contract**.

## Deploy on Replit

1. **Import** this repository into Replit. It reads `.replit`: Node.js 22, PostgreSQL 16, and Nix `llama-cpp` as a
   fallback model server.
2. **Database.** Open the Database tool and create a PostgreSQL database. It sets `DATABASE_URL`; tables are created
   on first use.
3. **Page reading.** Enable **Integrations → OpenAI**, or add a secret `OPENAI_API_KEY`. The default model is
   `gpt-4.1-mini`; set `VISION_MODEL` to change it.
4. **Run.** `scripts/start.sh` builds the app and serves it on port 3000 straight away. In the background it downloads
   llama.cpp and `Qwen3-4B-Instruct-2507-Q4_K_M.gguf`, starts the model, and restarts it if it ever stops. Log lines
   starting with `[model]` show progress; a review started before `[model] ready` waits for it.
5. **Deploy** as a **Reserved VM** with at least **4 vCPU / 8 GB RAM**. The model then stays loaded between visits.
   Avoid Autoscale: every cold start would download and load the model again.

A new deployment downloads the model again on its first start (a few minutes), because deployment disks are not kept.
The site works during that time; reviews wait until the model is ready.

| Variable | Default | Used for |
|---|---|---|
| `DATABASE_URL` | none | Accounts, reviews and saved contracts (required) |
| `OPENAI_API_KEY` or `VISION_BASE_URL` / `VISION_API_KEY` / `VISION_MODEL` | Replit AI Integrations, then OpenAI; `gpt-4.1-mini` | Reading pages |
| `LLAMA_THREADS` | `nproc` | CPU threads for the model |
| `MODEL_URL`, `LLAMA_TAG` | see `scripts/start.sh` | Swapping the model or the llama.cpp build |
| `LLM_BASE_URL` / `LLM_MODEL` | set by `start.sh` | Pointing at another OpenAI-compatible server |

If the model never becomes ready, check the `[model]` lines in the logs; `start.sh` prints the end of
`models/llama-server.log` whenever the server stops.

## Limits

- **Speed.** On CPU the model reviews one clause at a time, about 15 to 20 seconds each on 4 cores. Clauses appear as
  they finish, and a counter shows progress.
- **Quality.** A 4B model triages well, but its "before you sign" note can state specifics that are not in the cited
  article. The article text is always one click away, and the interface says to read it.
- **Scale.** Review jobs and rate limits live in memory and assume one server.
- **Not built yet.** A private archive of the original photos, lookup on official sites for missing laws, and e-mail
  reminders.

## Team

The Devs: Yazan Mahmoud Alnuaimi, Mamon Ahmad Mohammed AbedAlqader, Mohammed Saleh Mohammed Eid,
Anmar Arafat Mohammed Momani.

---

<sub>3aqdak gives information, not legal advice. For a binding opinion, consult a licensed Jordanian lawyer.</sub>
