import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { closeDb, getDb, withTransaction } from "../src/lib/db";
import {
  computeVoterHash,
  generateId,
  generateReceiptCode,
  hashInviteCode,
  hashPassword,
} from "../src/lib/crypto";
import { computeVoteHash, genesisHash } from "../src/lib/audit-chain";
import { pickOptionColor } from "../src/lib/format";

const resetMode = process.argv.includes("--reset");
const nowMs = Date.now();
const hoursAgo = (h: number) => new Date(nowMs - h * 3600 * 1000).toISOString();
const daysFromNow = (d: number) => new Date(nowMs + d * 86400 * 1000).toISOString();

function appendChainVote(
  db: DatabaseSync,
  pollId: string,
  prevHashRef: { value: string },
  voterKey: string,
  choices: Array<{ optionId: string; rankPosition: number | null; ratingValue: number | null }>,
  createdAt: string,
  segmentLabel: string | null,
  tokenId: string | null = null,
): void {
  const voteId = generateId();
  const receiptCode = generateReceiptCode();
  const voterHash = computeVoterHash(pollId, voterKey);
  const currHash = computeVoteHash({
    prevHash: prevHashRef.value,
    pollId,
    receiptCode,
    createdAt,
    choices,
  });
  db.prepare(
    `INSERT INTO votes (id, poll_id, user_id, token_id, voter_hash, receipt_code, segment_label, prev_hash, curr_hash, idempotency_key, created_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).run(voteId, pollId, tokenId, voterHash, receiptCode, segmentLabel, prevHashRef.value, currHash, createdAt);

  const insertChoice = db.prepare(
    "INSERT INTO vote_choices (id, vote_id, option_id, rank_position, rating_value) VALUES (?, ?, ?, ?, ?)",
  );
  for (const ch of choices) {
    insertChoice.run(generateId(), voteId, ch.optionId, ch.rankPosition, ch.ratingValue);
  }
  prevHashRef.value = currHash;
}

function seedUsers(db: DatabaseSync): { adminId: string; creatorId: string } {
  const adminId = generateId();
  const creatorId = generateId();
  const studentId = generateId();
  const stmt = db.prepare(
    "INSERT INTO users (id, name, email, password_hash, role, segment_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  stmt.run(adminId, "Panitia OSIS (Admin)", "admin@yukpilih.id", hashPassword("Panitia2026!"), "ADMIN", "Guru", hoursAgo(72));
  stmt.run(creatorId, "Raka Pratama (Creator)", "creator@yukpilih.id", hashPassword("Kreator2026!"), "USER", "Kelas XII PPLG", hoursAgo(70));
  stmt.run(studentId, "Nadia Putri (Siswa)", "siswa@yukpilih.id", hashPassword("Siswa2026!"), "USER", "Kelas XI PPLG", hoursAgo(68));
  return { adminId, creatorId };
}

function insertPollWithOptions(
  db: DatabaseSync,
  poll: {
    creatorId: string;
    slug: string;
    pin: string;
    title: string;
    description: string;
    votingType: string;
    accessMode: string;
    visibility: string;
    quorum: number;
    maxChoices: number;
    allowSegment: number;
    segments: string[];
    startHoursAgo: number;
    endDaysFromNow: number;
  },
  options: Array<{ label: string; desc: string }>,
): { pollId: string; optionIds: string[] } {
  const pollId = generateId();
  db.prepare(
    `INSERT INTO polls (
      id, creator_id, slug, join_pin, title, description, voting_type,
      access_mode, result_visibility, status, quorum_target, max_choices,
      allow_segment_tag, segment_options_json, starts_at, ends_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    pollId, poll.creatorId, poll.slug, poll.pin, poll.title, poll.description,
    poll.votingType, poll.accessMode, poll.visibility, poll.quorum, poll.maxChoices,
    poll.allowSegment, JSON.stringify(poll.segments), hoursAgo(poll.startHoursAgo),
    daysFromNow(poll.endDaysFromNow), hoursAgo(poll.startHoursAgo),
  );

  const insertOpt = db.prepare(
    "INSERT INTO poll_options (id, poll_id, label, description, color_token, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const optionIds = options.map((o, idx) => {
    const id = generateId();
    insertOpt.run(id, pollId, o.label, o.desc, pickOptionColor(idx), idx);
    return id;
  });
  return { pollId, optionIds };
}

function seedOsisIrvPoll(db: DatabaseSync, adminId: string): void {
  const { pollId, optionIds } = insertPollWithOptions(
    db,
    {
      creatorId: adminId,
      slug: "pemilihan-ketua-osis-2026",
      pin: "202601",
      title: "Pemilihan Ketua OSIS SMK Bina Mandiri 2026/2027",
      description: "Gunakan metode Ranked-Choice Voting (IRV): urutkan pasangan calon dari prioritas 1 hingga 4 agar pemenang meraih mayoritas mutlak (>50%).",
      votingType: "RANKED",
      accessMode: "OPEN",
      visibility: "REALTIME",
      quorum: 20,
      maxChoices: 4,
      allowSegment: 1,
      segments: ["Kelas X", "Kelas XI", "Kelas XII", "Guru"],
      startHoursAgo: 24,
      endDaysFromNow: 7,
    },
    [
      { label: "Paslon 01 — Raka & Nadia", desc: "Digitalisasi OSIS & Klub Karya Teknologi Terbuka" },
      { label: "Paslon 02 — Dimas & Sinta", desc: "Festival Kreativitas Siswa & Liga Olahraga Bulanan" },
      { label: "Paslon 03 — Fajar & Aulia", desc: "Koperasi Siswa Modern & Beasiswa Kompetisi" },
      { label: "Paslon 04 — Bima & Zahra", desc: "Sekolah Hijau & Pojok Aspirasi Mingguan" },
    ],
  );

  const patterns = [
    { order: [0, 2, 1, 3], segs: ["Kelas XII", "Kelas XII", "Kelas XII", "Kelas XI", "Kelas XI", "Kelas X", "Kelas X", "Kelas X", "Guru"] },
    { order: [1, 2, 0, 3], segs: ["Kelas XI", "Kelas XI", "Kelas XI", "Kelas X", "Kelas X", "Kelas XII", "Kelas XII"] },
    { order: [2, 1, 0, 3], segs: ["Kelas X", "Kelas X", "Kelas XI", "Kelas XII", "Guru"] },
    { order: [3, 2, 1, 0], segs: ["Kelas X", "Kelas XI", "Kelas XII"] },
  ];
  const prev = { value: genesisHash(pollId) };
  let idx = 0;
  for (const pat of patterns) {
    for (const seg of pat.segs) {
      idx += 1;
      appendChainVote(
        db,
        pollId,
        prev,
        `seed-osis-${idx}`,
        pat.order.map((optIdx, r) => ({ optionId: optionIds[optIdx], rankPosition: r + 1, ratingValue: null })),
        hoursAgo(20 - idx * 0.7),
        seg,
      );
    }
  }
}

function seedTokenAndSurveyPolls(db: DatabaseSync, adminId: string, creatorId: string): void {
  const tokPoll = insertPollWithOptions(
    db,
    {
      creatorId: adminId,
      slug: "destinasi-kunjungan-industri-pplg",
      pin: "202602",
      title: "Penentuan Lokasi Kunjungan Industri PPLG 2026",
      description: "Polling resmi menggunakan Token Sekali Pakai per siswa. Hasil terbuka setelah memilih untuk mencegah bandwagon bias.",
      votingType: "SINGLE",
      accessMode: "TOKEN_ONLY",
      visibility: "AFTER_VOTE",
      quorum: 15,
      maxChoices: 1,
      allowSegment: 1,
      segments: ["Kelas XI PPLG", "Kelas XII PPLG"],
      startHoursAgo: 18,
      endDaysFromNow: 5,
    },
    [
      { label: "Bandung Tech Park & Startup Hub", desc: "Kunjungan software house & inkubator teknologi" },
      { label: "Yogyakarta Game & AI Studio", desc: "Workshop pengembangan game dan produk digital" },
      { label: "Jakarta Fintech & Cloud Campus", desc: "Tur arsitektur cloud dan keamanan siber" },
      { label: "Surabaya Digital Creative Center", desc: "Eksplorasi multimedia interaktif dan IoT" },
    ],
  );

  const insertToken = db.prepare(
    "INSERT INTO invite_tokens (id, poll_id, code_hash, code_prefix, segment_label, used_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const p2Prev = { value: genesisHash(tokPoll.pollId) };
  [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3].forEach((optIdx, i) => {
    const tId = generateId();
    const code = `TKN-USED-${String(i + 1).padStart(4, "0")}`;
    const ts = hoursAgo(14 - i * 0.9);
    const seg = i % 2 === 0 ? "Kelas XII PPLG" : "Kelas XI PPLG";
    insertToken.run(tId, tokPoll.pollId, hashInviteCode(tokPoll.pollId, code), code.slice(0, 8), seg, ts, hoursAgo(16));
    appendChainVote(db, tokPoll.pollId, p2Prev, `invite:${tId}`, [{ optionId: tokPoll.optionIds[optIdx], rankPosition: 1, ratingValue: null }], ts, seg, tId);
  });

  ["TKN-DEMO-0001", "TKN-DEMO-0002", "TKN-DEMO-0003", "TKN-DEMO-0004", "TKN-DEMO-0005"].forEach((code, i) => {
    insertToken.run(generateId(), tokPoll.pollId, hashInviteCode(tokPoll.pollId, code), code.slice(0, 8), i % 2 === 0 ? "Kelas XII PPLG" : "Kelas XI PPLG", null, hoursAgo(12));
  });

  const labPoll = insertPollWithOptions(
    db,
    {
      creatorId,
      slug: "evaluasi-fasilitas-lab-komputer",
      pin: "202603",
      title: "Evaluasi Kualitas Fasilitas Laboratorium PPLG",
      description: "Berikan penilaian objektif skala 1 (Sangat Kurang) sampai 5 (Sangat Baik) pada tiap aspek lab praktik.",
      votingType: "RATING",
      accessMode: "OPEN",
      visibility: "REALTIME",
      quorum: 12,
      maxChoices: 4,
      allowSegment: 1,
      segments: ["Kelas XI PPLG", "Kelas XII PPLG"],
      startHoursAgo: 12,
      endDaysFromNow: 10,
    },
    [
      { label: "Performa PC & IDE Pengembangan", desc: "Spesifikasi RAM, SSD, dan responsivitas build" },
      { label: "Stabilitas Koneksi Internet Lab", desc: "Kecepatan unduh paket & akses dokumentasi" },
      { label: "Kenyamanan Ruang & Pendingin", desc: "Sirkulasi udara, pencahayaan, dan ergonomi" },
      { label: "Ketersediaan Modul & Referensi", desc: "Kelengkapan panduan praktikum dan proyek" },
    ],
  );
  const p3Prev = { value: genesisHash(labPoll.pollId) };
  [
    [5, 4, 4, 5], [4, 3, 4, 5], [5, 4, 5, 4], [4, 2, 4, 4], [5, 3, 5, 5],
    [4, 4, 3, 5], [5, 3, 4, 4], [3, 2, 4, 4], [4, 4, 5, 5], [5, 4, 4, 4],
    [4, 3, 5, 5], [5, 5, 4, 5], [4, 3, 3, 4], [5, 4, 4, 5], [4, 3, 4, 4],
  ].forEach((scores, i) => {
    appendChainVote(
      db,
      labPoll.pollId,
      p3Prev,
      `seed-lab-${i + 1}`,
      labPoll.optionIds.map((id, oIdx) => ({ optionId: id, rankPosition: null, ratingValue: scores[oIdx] })),
      hoursAgo(10 - i * 0.5),
      i % 2 === 0 ? "Kelas XII PPLG" : "Kelas XI PPLG",
    );
  });

  const cmPoll = insertPollWithOptions(
    db,
    {
      creatorId,
      slug: "cabang-lomba-classmeeting-2026",
      pin: "202604",
      title: "Pemilihan Cabang Lomba Classmeeting Akhir Semester",
      description: "Pilih maksimal 2 cabang lomba favorit kelasmu. Mode Terkunci (Sealed) aktif hingga voting resmi ditutup panitia.",
      votingType: "MULTIPLE",
      accessMode: "OPEN",
      visibility: "SEALED_UNTIL_CLOSE",
      quorum: 10,
      maxChoices: 2,
      allowSegment: 0,
      segments: [],
      startHoursAgo: 6,
      endDaysFromNow: 3,
    },
    [
      { label: "Web Design Sprint (3 Jam)", desc: "Tantangan landing page responsif antar kelas" },
      { label: "Turnamen Futsal Antar Kelas", desc: "Sistem gugur 5v5 lapangan utama" },
      { label: "Lomba Poster & UI Showcase", desc: "Karya desain tema teknologi hijau" },
      { label: "Cerdas Cermat Informatika", desc: "Kuis cepat logika, jaringan, dan basis data" },
      { label: "E-Sport Mobile Turnamen", desc: "Kompetisi tim perwakilan tiap kelas" },
    ],
  );
  const p4Prev = { value: genesisHash(cmPoll.pollId) };
  ([[0, 3], [0, 2], [1, 4], [0, 1], [2, 3], [0, 4], [1, 3], [0, 2]] as Array<[number, number]>).forEach(([a, b], i) => {
    appendChainVote(
      db,
      cmPoll.pollId,
      p4Prev,
      `seed-cm-${i + 1}`,
      [
        { optionId: cmPoll.optionIds[a], rankPosition: 1, ratingValue: null },
        { optionId: cmPoll.optionIds[b], rankPosition: 2, ratingValue: null },
      ],
      hoursAgo(5 - i * 0.4),
      null,
    );
  });
}

function seed(): void {
  const dbPath = process.env.YUKPILIH_DB_PATH || path.join(process.cwd(), "data", "yukpilih.db");
  if (resetMode && dbPath !== ":memory:" && fs.existsSync(dbPath)) {
    closeDb();
    for (const suffix of ["", "-wal", "-shm"]) {
      const target = `${dbPath}${suffix}`;
      if (fs.existsSync(target)) fs.unlinkSync(target);
    }
  }

  const db = getDb();
  const existingUsers = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (existingUsers.count > 0 && !resetMode) {
    console.log("[YukPilih Seed] Database sudah berisi data. Gunakan `npm run seed:reset` untuk reset ulang.");
    return;
  }

  withTransaction(db, () => {
    const { adminId, creatorId } = seedUsers(db);
    seedOsisIrvPoll(db, adminId);
    seedTokenAndSurveyPolls(db, adminId, creatorId);
  });

  console.log("[YukPilih Seed] Berhasil membuat data demo lengkap:");
  console.log("  - Akun Admin  : admin@yukpilih.id / Panitia2026!");
  console.log("  - Akun Creator: creator@yukpilih.id / Kreator2026!");
  console.log("  - Akun Siswa  : siswa@yukpilih.id / Siswa2026!");
  console.log("  - PIN Demo    : 202-601 (OSIS IRV), 202-602 (Token Kunjungan), 202-603 (Rating Lab), 202-604 (Sealed Classmeeting)");
  console.log("  - Token Uji   : TKN-DEMO-0001 s.d. TKN-DEMO-0005 (untuk polling 202-602)");
}

seed();
closeDb();
