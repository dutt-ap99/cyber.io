import { BreachedService, RiskLevel } from '../types';

export const checkBreaches = async (email: string, usernames: string[] = []): Promise<BreachedService[]> => {
  const accountsToCheck = [email, ...usernames].filter(Boolean);
  const seenNames = new Set<string>();

  const results = await Promise.all(
    accountsToCheck.map(async (account) => {
      try {
        const response = await fetch('/api/pwned', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ account }),
        });

        if (!response.ok) {
          console.error(`Failed to fetch breaches for ${account}:`, response.statusText);
          return [];
        }

        return await response.json();
      } catch (error) {
        console.error(`Error checking breaches for ${account}:`, error);
        return [];
      }
    })
  );

  const allBreaches: BreachedService[] = [];
  for (const data of results) {
    if (Array.isArray(data)) {
      for (const breach of data) {
        if (!seenNames.has(breach.Name)) {
          seenNames.add(breach.Name);
          allBreaches.push({
            name: breach.Name,
            domain: breach.Domain,
            breachDate: breach.BreachDate,
            description: breach.Description,
            dataClasses: breach.DataClasses,
            riskLevel: mapToRiskLevel(breach.DataClasses),
          });
        }
      }
    }
  }

  return allBreaches;
};

// Helper function to map data classes to a risk level
const criticalDataSet = new Set(['Passwords', 'Credit cards', 'Bank account numbers', 'Social security numbers', 'Passports']);
const highDataSet = new Set(['Email addresses', 'Physical addresses', 'Phone numbers', 'Dates of birth', 'Biometric data']);

function mapToRiskLevel(dataClasses: string[]): RiskLevel {
  if (dataClasses.some(dc => criticalDataSet.has(dc))) {
    return RiskLevel.CRITICAL;
  }

  if (dataClasses.some(dc => highDataSet.has(dc))) {
    return RiskLevel.HIGH;
  }

  return RiskLevel.MEDIUM;
}
