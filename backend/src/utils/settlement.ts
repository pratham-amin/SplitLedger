export interface MemberBalance {
  userId: string;
  netCents: number;
}

export interface SuggestedSettlement {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
}

export function calculateSettlements(
  balances: MemberBalance[]
): SuggestedSettlement[] {
  const creditors = balances
    .filter((member) => member.netCents > 0)
    .map((member) => ({ ...member }))
    .sort((a, b) => a.userId.localeCompare(b.userId));

  const debtors = balances
    .filter((member) => member.netCents < 0)
    .map((member) => ({
      userId: member.userId,
      netCents: Math.abs(member.netCents),
    }))
    .sort((a, b) => a.userId.localeCompare(b.userId));

  const totalCredit = creditors.reduce(
    (sum, member) => sum + member.netCents,
    0
  );

  const totalDebt = debtors.reduce(
    (sum, member) => sum + member.netCents,
    0
  );

  if (totalCredit !== totalDebt) {
    throw new Error("INVALID_GROUP_BALANCES");
  }

  const settlements: SuggestedSettlement[] = [];

  let debtorIndex = 0;
  let creditorIndex = 0;

  while (
    debtorIndex < debtors.length &&
    creditorIndex < creditors.length
  ) {
    const debtor = debtors[debtorIndex]!;
    const creditor = creditors[creditorIndex]!;

    const amountCents = Math.min(
      debtor.netCents,
      creditor.netCents
    );

    if (amountCents > 0) {
      settlements.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountCents,
      });
    }

    debtor.netCents -= amountCents;
    creditor.netCents -= amountCents;

    if (debtor.netCents === 0) debtorIndex++;
    if (creditor.netCents === 0) creditorIndex++;
  }

  return settlements;
}