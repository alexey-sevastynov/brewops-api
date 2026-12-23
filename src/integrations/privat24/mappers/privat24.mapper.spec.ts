import { buildPrivat24Summary, mapPrivat24Balance, mapPrivat24Transaction } from "./privat24.mapper";

describe("privat24.mapper", () => {
    it("maps credit and debit transactions accurately", () => {
        const incoming = mapPrivat24Transaction({
            TECHNICAL_TRANSACTION_ID: "tx-1",
            REF: "REF1",
            NUM_DOC: "101",
            TRANTYPE: "C",
            PR_PR: "r",
            FL_REAL: "r",
            SUM: "1250.50",
            SUM_E: "1250.50",
            CCY: "UAH",
            DATE_TIME_DAT_OD_TIM_P: "23.12.2026 10:20:30",
            DAT_OD: "23.12.2026",
            TIM_P: "10:20:30",
            OSND: "Оплата за каву",
            AUT_CNTR_NAM: "ТОВ Кава Груп",
            AUT_CNTR_CRF: "12345678",
            AUT_CNTR_ACC: "UA213052990000026007233566001",
        });

        const outgoing = mapPrivat24Transaction({
            ID: "tx-2",
            REF: "REF2",
            TRANTYPE: "D",
            PR_PR: "p",
            FL_REAL: "r",
            SUM: "-300,25",
            CCY: "UAH",
            DAT_OD: "23.12.2026",
            OSND: "Закупівля молока",
            AUT_CNTR_NAM: "ФОП Іванов",
        });

        expect(incoming.direction).toBe("incoming");
        expect(incoming.status).toBe("completed");
        expect(incoming.amount).toBe(1250.5);
        expect(incoming.date).toBe("2026-12-23T10:20:30");

        expect(outgoing.direction).toBe("outgoing");
        expect(outgoing.status).toBe("pending");
        expect(outgoing.amount).toBe(300.25);
        expect(outgoing.amountUah).toBe(300.25);
    });

    it("maps balances and aggregates summary excluding reversed/rejected/informational items", () => {
        const txs = [
            mapPrivat24Transaction({ TRANTYPE: "C", PR_PR: "r", FL_REAL: "r", SUM: "1000.00" }),
            mapPrivat24Transaction({ TRANTYPE: "D", PR_PR: "r", FL_REAL: "r", SUM: "350.50" }),
            mapPrivat24Transaction({ TRANTYPE: "C", PR_PR: "t", FL_REAL: "r", SUM: "500.00" }),
            mapPrivat24Transaction({ TRANTYPE: "D", PR_PR: "n", FL_REAL: "r", SUM: "200.00" }),
            mapPrivat24Transaction({ TRANTYPE: "C", PR_PR: "r", FL_REAL: "i", SUM: "999.00" }),
        ];

        const balance = mapPrivat24Balance({
            acc: "UA213052990000026007233566001",
            nameACC: "Основний рахунок",
            currency: "UAH",
            balanceIn: "5000.00",
            balanceInEq: "5000.00",
            balanceOut: "5649.50",
            balanceOutEq: "5649.50",
            turnoverDebt: "350.50",
            turnoverDebtEq: "350.50",
            turnoverCred: "1000.00",
            turnoverCredEq: "1000.00",
            is_final_bal: true,
        });

        expect(balance.balanceOut).toBe(5649.5);
        expect(balance.isFinalBalance).toBe(true);

        const summary = buildPrivat24Summary(txs, [balance]);
        expect(summary).toEqual({
            totalIncoming: 1000,
            totalOutgoing: 350.5,
            netFlow: 649.5,
            incomingCount: 1,
            outgoingCount: 1,
            totalCount: 5,
            currency: "UAH",
            totalBalanceOut: 5649.5,
        });
    });
});
