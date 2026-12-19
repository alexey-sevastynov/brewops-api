export const kavappErrorMessages = {
    authenticationFailed: "Kavapp authentication failed.",
    authenticationRequestFailed: "Kavapp authentication request failed.",
    inventoryFetchFailed: "Failed to fetch inventory from Kavapp.",
    primeCostFetchFailed: "Failed to fetch prime cost from Kavapp.",
    usageFetchFailed: "Failed to fetch ingredient usage from Kavapp.",
    salesFetchFailed: "Failed to fetch sales reports from Kavapp.",
    missingIdentifier: `Kavapp item is missing a valid identifier`,
    unexpectedResponse: "Kavapp response format changed.",
} as const;
