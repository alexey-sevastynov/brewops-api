export const kavappLogMessages = {
    contractChanged: (endpoint: string, problems: string[]) =>
        [`Kavapp response format changed: ${endpoint}`, ...problems.map((problem) => `• ${problem}`)].join(
            "\n",
        ),
    requestFailed: (endpoint: string, errorMessage: string) =>
        `Kavapp request failed: ${endpoint}: ${errorMessage}`,
} as const;
