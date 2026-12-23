export interface Privat24RawSettings {
    phase?: string;
    dates_without_oper_day?: string[];
    today?: string;
    lastday?: string;
    work_balance?: string;
    date_open_acc?: string;
    server_date_time?: string;
    version?: string;
}

export interface Privat24RawSettingsResponse {
    status?: string;
    type?: string;
    settings?: Privat24RawSettings;
    message?: string;
    error?: string;
}

export interface Privat24RawTransaction {
    AUT_MY_CRF?: string;
    AUT_MY_MFO?: string;
    AUT_MY_ACC?: string;
    AUT_MY_NAM?: string;
    AUT_MY_MFO_NAME?: string;
    AUT_MY_MFO_CITY?: string;
    AUT_CNTR_CRF?: string;
    AUT_CNTR_MFO?: string;
    AUT_CNTR_ACC?: string;
    AUT_CNTR_NAM?: string;
    AUT_CNTR_MFO_NAME?: string;
    AUT_CNTR_MFO_CITY?: string;
    CCY?: string;
    FL_REAL?: string;
    PR_PR?: string;
    DOC_TYP?: string;
    NUM_DOC?: string;
    DAT_KL?: string;
    DAT_OD?: string;
    OSND?: string;
    SUM?: string;
    SUM_E?: string;
    REF?: string;
    REFN?: string;
    TIM_P?: string;
    DATE_TIME_DAT_OD_TIM_P?: string;
    ID?: string;
    TRANTYPE?: string;
    DLR?: string;
    TECHNICAL_TRANSACTION_ID?: string;
}

export interface Privat24RawTransactionsResponse {
    status?: string;
    type?: string;
    exist_next_page?: boolean;
    next_page_id?: string;
    transactions?: Privat24RawTransaction[];
    message?: string;
    error?: string;
}

export interface Privat24RawBalance {
    acc?: string;
    currency?: string;
    balanceIn?: string;
    balanceInEq?: string;
    balanceOut?: string;
    balanceOutEq?: string;
    turnoverDebt?: string;
    turnoverDebtEq?: string;
    turnoverCred?: string;
    turnoverCredEq?: string;
    bgfIBrnm?: string;
    brnm?: string;
    dpd?: string;
    nameACC?: string;
    state?: string;
    atp?: string;
    flmn?: string;
    date_open_acc_reg?: string;
    date_open_acc_sys?: string;
    date_close_acc?: string;
    is_final_bal?: boolean;
}

export interface Privat24RawBalancesResponse {
    status?: string;
    type?: string;
    exist_next_page?: boolean;
    next_page_id?: string;
    balances?: Privat24RawBalance[];
    message?: string;
    error?: string;
}
