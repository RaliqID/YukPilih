import type { IrvResult, IrvRound, IrvTransfer } from "./types";

export interface IrvOption {
  id: string;
  label: string;
}

export function computeInstantRunoff(
  options: IrvOption[],
  ballots: string[][],
): IrvResult {
  const optionMap = new Map(options.map((opt) => [opt.id, opt.label]));
  const activeSet = new Set(options.map((opt) => opt.id));
  const totalBallots = ballots.length;

  if (options.length === 0 || totalBallots === 0) {
    return {
      winnerOptionId: null,
      totalBallots,
      isTie: false,
      rounds: [],
    };
  }

  const bordaScores = new Map<string, number>();
  for (const opt of options) bordaScores.set(opt.id, 0);
  for (const ballot of ballots) {
    const maxPts = options.length;
    ballot.forEach((optId, idx) => {
      if (bordaScores.has(optId)) {
        bordaScores.set(optId, (bordaScores.get(optId) ?? 0) + Math.max(0, maxPts - idx));
      }
    });
  }

  const rounds: IrvRound[] = [];
  let roundNumber = 1;

  while (activeSet.size > 0) {
    const counts = new Map<string, number>();
    for (const id of activeSet) counts.set(id, 0);

    let activeBallots = 0;
    let exhaustedBallots = 0;

    for (const ballot of ballots) {
      const topChoice = ballot.find((id) => activeSet.has(id));
      if (topChoice) {
        counts.set(topChoice, (counts.get(topChoice) ?? 0) + 1);
        activeBallots += 1;
      } else {
        exhaustedBallots += 1;
      }
    }

    const majorityThreshold = Math.floor(activeBallots / 2) + 1;
    const standings = Array.from(activeSet)
      .map((optionId) => {
        const votes = counts.get(optionId) ?? 0;
        const percentage =
          activeBallots > 0 ? Number(((votes / activeBallots) * 100).toFixed(1)) : 0;
        return {
          optionId,
          label: optionMap.get(optionId) ?? optionId,
          votes,
          percentage,
        };
      })
      .sort((a, b) => {
        if (b.votes !== a.votes) return b.votes - a.votes;
        const bordaDiff = (bordaScores.get(b.optionId) ?? 0) - (bordaScores.get(a.optionId) ?? 0);
        if (bordaDiff !== 0) return bordaDiff;
        return a.optionId.localeCompare(b.optionId);
      });

    if (activeBallots === 0) {
      rounds.push({
        roundNumber,
        activeBallots: 0,
        exhaustedBallots,
        majorityThreshold: 1,
        standings,
        winnerOptionId: null,
        eliminatedOptionId: null,
        transfers: [],
      });
      return { winnerOptionId: null, totalBallots, isTie: true, rounds };
    }

    const leader = standings[0];
    if (leader.votes >= majorityThreshold || activeSet.size === 1) {
      const topTied = standings.filter((s) => s.votes === leader.votes);
      const isTie = activeSet.size > 1 && topTied.length > 1 && leader.votes < majorityThreshold;
      rounds.push({
        roundNumber,
        activeBallots,
        exhaustedBallots,
        majorityThreshold,
        standings,
        winnerOptionId: isTie ? null : leader.optionId,
        eliminatedOptionId: null,
        transfers: [],
      });
      return {
        winnerOptionId: isTie ? null : leader.optionId,
        totalBallots,
        isTie,
        rounds,
      };
    }

    const lowestVotes = standings[standings.length - 1].votes;
    const allEqual = standings.every((s) => s.votes === lowestVotes);
    if (allEqual && standings.length === 2) {
      rounds.push({
        roundNumber,
        activeBallots,
        exhaustedBallots,
        majorityThreshold,
        standings,
        winnerOptionId: null,
        eliminatedOptionId: null,
        transfers: [],
      });
      return { winnerOptionId: null, totalBallots, isTie: true, rounds };
    }

    const lowestCandidates = standings.filter((s) => s.votes === lowestVotes);
    lowestCandidates.sort((a, b) => {
      const bordaDiff = (bordaScores.get(a.optionId) ?? 0) - (bordaScores.get(b.optionId) ?? 0);
      if (bordaDiff !== 0) return bordaDiff;
      return b.optionId.localeCompare(a.optionId);
    });
    const eliminatedOptionId = lowestCandidates[0].optionId;

    const nextActive = new Set(activeSet);
    nextActive.delete(eliminatedOptionId);

    const transferMap = new Map<string | null, number>();
    for (const ballot of ballots) {
      const currentTop = ballot.find((id) => activeSet.has(id));
      if (currentTop !== eliminatedOptionId) continue;
      const nextTop = ballot.find((id) => nextActive.has(id)) ?? null;
      transferMap.set(nextTop, (transferMap.get(nextTop) ?? 0) + 1);
    }

    const transfers: IrvTransfer[] = Array.from(transferMap.entries())
      .map(([toOptionId, count]) => ({ toOptionId, count }))
      .sort((a, b) => b.count - a.count);

    rounds.push({
      roundNumber,
      activeBallots,
      exhaustedBallots,
      majorityThreshold,
      standings,
      winnerOptionId: null,
      eliminatedOptionId,
      transfers,
    });

    activeSet.delete(eliminatedOptionId);
    roundNumber += 1;
  }

  return { winnerOptionId: null, totalBallots, isTie: true, rounds };
}
