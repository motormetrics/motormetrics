// Data extracted from faq-section.tsx because "use client" modules
// don't expose non-component exports to Server Components.

import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  biddingOrdinal,
  COE_CATEGORIES,
  type CoeExercise,
  formatMonth,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { SITE_TITLE } from "@web/config";

export interface FAQItem {
  question: string;
  answer: string;
}

export interface FAQSectionData {
  title: string;
  items: FAQItem[];
}

/**
 * The highest closing premium per category, built from LTA's results so it
 * changes when a record falls. Takes the exercises oldest first; a tie keeps
 * the exercise that set the high. The results start in 2010, so the answer
 * names its first month rather than claiming every exercise ever held.
 */
export function highestCoeAnswer(exercises: CoeExercise[]): string | undefined {
  const [first] = exercises;
  const records = COE_CATEGORIES.flatMap((category) => {
    let record: { exercise: CoeExercise; premium: number } | undefined;
    for (const exercise of exercises) {
      const premium = exercise.results[category]?.premium;
      if (premium !== undefined && premium > (record?.premium ?? 0)) {
        record = { exercise, premium };
      }
    }
    return record
      ? [
          `${formatCurrency(record.premium)} for ${category} (${biddingOrdinal(record.exercise.biddingNo)} bidding, ${formatMonth(record.exercise.month)})`,
        ]
      : [];
  });

  return first && records.length > 0
    ? `Since ${formatMonth(first.month)}, the highest closing premiums in LTA's results are ${records.join(", ")}.`
    : undefined;
}

/** Every question, with the COE records quoted once there are results. */
export const buildFaqSections = (
  exercises: CoeExercise[],
): FAQSectionData[] => {
  const highestCoe = highestCoeAnswer(exercises);
  return [
    {
      title: "Certificate of Entitlement (COE)",
      items: [
        {
          question: "What is COE in Singapore?",
          answer:
            "Certificate of Entitlement (COE) is a quota licence required in Singapore to own a vehicle. It gives the holder the right to register, purchase and use a vehicle in Singapore for a period of 10 years. The COE system was introduced in May 1990 to control vehicle population growth and manage traffic congestion.",
        },
        {
          question: "How does COE bidding work?",
          answer:
            "COE bidding exercises are held twice monthly. Each opens at 12pm on the first or third Monday of the month and closes at 4pm on the Wednesday. Bidders submit their bids for different vehicle categories through authorised dealers or online platforms. COE is awarded to the highest bidders up to the quota available for each category. The COE price for that category is $1 above the highest unsuccessful bid, and every successful bidder pays it.",
        },
        {
          question: "What are the COE categories?",
          answer:
            "There are 5 COE categories: Category A (cars up to 1,600cc and 130bhp, electric cars with power up to 110kW), Category B (cars above 1,600cc or 130bhp, electric cars with power above 110kW), Category C (goods vehicles and buses), Category D (motorcycles), and Category E (open category for all vehicle types).",
        },
        {
          question: "How long is COE valid?",
          answer:
            "COE is valid for 10 years from the date of vehicle registration. After 10 years, vehicle owners must either renew their COE for another 5 or 10 years by paying the Prevailing Quota Premium (PQP), or deregister their vehicle.",
        },
        {
          question: "What affects COE prices?",
          answer:
            "COE prices are determined by supply and demand. Key factors include the quarterly quota set by LTA (based on vehicle scrappage and target vehicle population growth), economic conditions, consumer confidence, interest rates, and seasonal demand patterns. External factors like global chip shortages or new model launches can also influence demand.",
        },
        ...(highestCoe
          ? [
              {
                question: "What is the highest COE price ever?",
                answer: highestCoe,
              },
            ]
          : []),
      ],
    },
    {
      title: "Car Registration and Market Trends",
      items: [
        {
          question: "How often is car registration data updated?",
          answer:
            "Car registration data is updated monthly following the Land Transport Authority's (LTA) official data releases. The data typically becomes available 2-3 weeks after the end of each month and includes comprehensive breakdowns by manufacturer, fuel type, and vehicle category.",
        },
        {
          question: `What data sources does ${SITE_TITLE} use?`,
          answer:
            "All vehicle registration and COE data is sourced directly from Singapore's Land Transport Authority (LTA), ensuring accuracy and official government backing. We process and format this data to provide insights and analytics for easier understanding of market trends.",
        },
        {
          question: "Why do some months show higher car registrations?",
          answer:
            "Car registration patterns can vary due to several factors including COE price fluctuations, new model launches, promotional periods by dealers, economic conditions, and seasonal buying patterns. Lower COE prices or attractive financing options typically lead to higher registrations.",
        },
      ],
    },
    {
      title: "Electric and Hybrid Vehicles",
      items: [
        {
          question: "How are electric vehicles categorised for COE?",
          answer:
            "Electric vehicles are categorised based on their power output: those with power up to 110kW fall under Category A, while those with power above 110kW are placed in Category B. This system treats electric vehicles similarly to petrol cars based on their performance characteristics.",
        },
        {
          question: "What incentives exist for electric vehicles?",
          answer:
            "Two rebates lower the Additional Registration Fee (ARF) on electric cars. The Electric Vehicle Early Adoption Incentive (EEAI) covers cars registered up to 31 December 2026, and the Vehicular Emissions Scheme (VES) covers cars registered up to 31 December 2027. The government aims to phase out internal combustion engine vehicles by 2040.",
        },
        {
          question: "What is the difference between AC and DC charging?",
          answer:
            "AC chargers, typically 7 to 22 kW, use the car's onboard charger and suit overnight or workplace parking. DC fast chargers, from about 30 kW, bypass it and charge much faster, and the more powerful ones can add most of a battery in under an hour. DC charging usually costs more per kWh.",
        },
      ],
    },
    {
      title: "PARF and Vehicle Deregistration",
      items: [
        {
          question: "What is PARF?",
          answer:
            "The Preferential Additional Registration Fee (PARF) is a rebate given when you deregister a car that is not more than 10 years old. It is calculated as a percentage of the Additional Registration Fee (ARF) paid at registration, with the percentage decreasing as the vehicle ages. No PARF rebate is given for vehicles older than 10 years.",
        },
        {
          question: "What changed with PARF in Budget 2026?",
          answer:
            "Budget 2026 reduced PARF rebate percentages by 45 percentage points across all vehicle age brackets. For example, vehicles aged 5 years or younger now receive 30% of ARF (down from 75%). The rebate cap was also halved from $60,000 to $30,000. These changes apply to vehicles registered with COEs obtained from the 2nd bidding exercise in February 2026 onwards.",
        },
        {
          question: "How is the PARF rebate calculated?",
          answer:
            "The PARF rebate equals a percentage of the ARF you paid when registering the vehicle, based on the vehicle's age at deregistration. Under the new rates (effective Feb 2026): 30% for vehicles 5 years and younger, 25% for >5-6 years, 20% for >6-7 years, 15% for >7-8 years, 10% for >8-9 years, 5% for >9-10 years, and nil for vehicles over 10 years. The rebate is capped at $30,000.",
        },
      ],
    },
    {
      title: `Using ${SITE_TITLE}`,
      items: [
        {
          question: "How can I access historical data?",
          answer:
            "Historical data is available through our website's month selector feature on various pages. You can also access our API endpoints for programmatic access. COE results go back to January 2010 and car registrations to January 2016.",
        },
      ],
    },
  ];
};
