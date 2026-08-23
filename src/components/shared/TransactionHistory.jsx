import { useState } from 'react';
import { useInvestmentTransactions } from '../../hooks/useInvestmentTransactions';
import { useToastCtx } from '../layout/AppShell';
import { TransactionForm } from '../forms/TransactionForm';
import { Modal } from '../ui/Modal';
import { Confirm } from '../ui/Confirm';
import { Button } from '../ui/Button';
import { C, FONT } from '../../utils/constants';

const TYPE_COLOR = {
  Buy: C.primary, Contribution: C.primary,
  Sell: C.danger, Withdrawal: C.danger,
  Dividend: C.accent, InterestCredit: C.accent,
  Bonus: C.indigo,
};

export function TransactionHistory({ investmentId, investmentType, currency }) {
  const toast = useToastCtx();
  const { transactions, addTransaction, deleteTransaction } = useInvestmentTransactions(investmentId);
  const [showForm,   setShowForm]   = useState(false);
  const [confirmId,  setConfirmId]  = useState(null);

  const sym = currency === 'USD' ? '$' : '₹';

  const handleSave = async (data) => {
    await addTransaction(data);
    toast.push('Transaction added');
    setShowForm(false);
  };

  const handleDelete = async () => {
    await deleteTransaction(confirmId);
    toast.push('Transaction deleted', 'warn');
    setConfirmId(null);
  };

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.textSoft, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Transaction History · {transactions.length} entries
        </div>
        <Button label="+ Add Transaction" onClick={() => setShowForm(true)} variant="ghost" small />
      </div>

      {transactions.length === 0 ? (
        <div style={{ fontFamily: FONT, fontSize: 14, color: C.textSoft, textAlign: 'center', padding: '20px 0', border: `1.5px dashed ${C.border}`, borderRadius: 8 }}>
          No transactions yet — add one to start tracking XIRR
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                {['Date', 'Type', 'Amount', 'Units', 'Price/Unit', 'Notes', ''].map(h => (
                  <th key={h} style={{ fontFamily: FONT, fontSize: 12, fontWeight: 600, color: C.textSoft, textAlign: 'left', padding: '6px 8px', textTransform: 'uppercase', letterSpacing: 0.4, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {transactions.map(tx => (
                <tr key={tx.id} style={{ borderBottom: `1px solid ${C.borderLight}` }}>
                  <td style={{ fontFamily: FONT, padding: '8px 8px', color: C.textMid, whiteSpace: 'nowrap' }}>{tx.date}</td>
                  <td style={{ fontFamily: FONT, padding: '8px 8px' }}>
                    <span style={{ background: (TYPE_COLOR[tx.type] || C.textSoft) + '18', color: TYPE_COLOR[tx.type] || C.textSoft, borderRadius: 4, padding: '2px 8px', fontSize: 12, fontWeight: 600 }}>
                      {tx.type}
                    </span>
                  </td>
                  <td style={{ fontFamily: FONT, padding: '8px 8px', fontWeight: 600, color: C.text, whiteSpace: 'nowrap' }}>
                    {sym}{tx.amount.toLocaleString('en-IN')}
                  </td>
                  <td style={{ fontFamily: FONT, padding: '8px 8px', color: C.textMid }}>{tx.units != null ? tx.units.toLocaleString() : '—'}</td>
                  <td style={{ fontFamily: FONT, padding: '8px 8px', color: C.textMid }}>
                    {tx.price_per_unit != null ? `${sym}${Number(tx.price_per_unit).toLocaleString('en-IN')}` : '—'}
                  </td>
                  <td style={{ fontFamily: FONT, padding: '8px 8px', color: C.textSoft, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tx.notes || '—'}</td>
                  <td style={{ padding: '8px 8px' }}>
                    <button onClick={() => setConfirmId(tx.id)} style={{ fontFamily: FONT, fontSize: 12, color: C.danger, background: 'none', border: 'none', cursor: 'pointer', padding: '2px 6px' }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <Modal title="Add Transaction" onClose={() => setShowForm(false)} width={440}>
          <TransactionForm
            investmentType={investmentType}
            currency={currency}
            onSave={handleSave}
            onClose={() => setShowForm(false)}
          />
        </Modal>
      )}

      {confirmId && (
        <Confirm
          message="Delete this transaction? This will recalculate unit counts."
          onConfirm={handleDelete}
          onCancel={() => setConfirmId(null)}
        />
      )}
    </div>
  );
}
