import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeInstantRunoff } from "../src/lib/irv-engine";

describe("Instant-Runoff Voting (IRV) Engine", () => {
  const options = [
    { id: "A", label: "Paslon A" },
    { id: "B", label: "Paslon B" },
    { id: "C", label: "Paslon C" },
  ];

  it("menentukan pemenang langsung pada ronde 1 jika meraih mayoritas >50%", () => {
    const ballots = [
      ["A", "B", "C"],
      ["A", "C", "B"],
      ["A", "B", "C"],
      ["B", "C", "A"],
      ["C", "B", "A"],
    ];
    const result = computeInstantRunoff(options, ballots);
    assert.equal(result.winnerOptionId, "A");
    assert.equal(result.rounds.length, 1);
    assert.equal(result.isTie, false);
  });

  it("mengeliminasi kandidat terendah dan mentransfer suara hingga mayoritas tercapai", () => {
    // Ronde 1: A=4, B=3, C=2 (total=9, butuh 5). C dieliminasi -> kedua suara C pindah ke B -> B=5 (menang!)
    const ballots = [
      ["A", "B", "C"],
      ["A", "C", "B"],
      ["A", "B", "C"],
      ["A", "C", "B"],
      ["B", "C", "A"],
      ["B", "A", "C"],
      ["B", "C", "A"],
      ["C", "B", "A"],
      ["C", "B", "A"],
    ];
    const result = computeInstantRunoff(options, ballots);
    assert.equal(result.rounds.length, 2);
    assert.equal(result.rounds[0].eliminatedOptionId, "C");
    assert.deepEqual(result.rounds[0].transfers, [{ toOptionId: "B", count: 2 }]);
    assert.equal(result.winnerOptionId, "B");
    assert.equal(result.rounds[1].standings[0].votes, 5);
  });

  it("menghitung exhausted ballots dengan benar ketika pemilih hanya memberi 1 peringkat", () => {
    const ballots = [
      ["A"],
      ["A"],
      ["B"],
      ["B"],
      ["C"],
    ];
    const result = computeInstantRunoff(options, ballots);
    assert.equal(result.rounds[0].eliminatedOptionId, "C");
    assert.equal(result.rounds[1].exhaustedBallots, 1);
    assert.equal(result.rounds[1].activeBallots, 4);
    assert.equal(result.isTie, true);
  });

  it("menangani daftar suara kosong secara aman", () => {
    const result = computeInstantRunoff(options, []);
    assert.equal(result.winnerOptionId, null);
    assert.equal(result.rounds.length, 0);
  });
});
