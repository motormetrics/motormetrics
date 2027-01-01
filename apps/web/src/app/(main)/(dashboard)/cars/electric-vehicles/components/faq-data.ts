import type { Faq } from "@web/components/shared/page-faq";

/**
 * Questions people search about electric cars in Singapore, worded the way
 * they search them. Shared by the accordion and the FAQPage schema so the two
 * always match. The first answer leads with `summary`, the year-to-date figures in
 * a sentence built from the same data as the leaderboard.
 */
export const buildElectricVehiclesFaqs = (summary?: string): Faq[] => [
  {
    question: "How many electric cars are there in Singapore?",
    answer: `${summary ? `${summary} Source: LTA. ` : ""}The electric share headline at the top of this page gives the number of electric cars registered in the selected month and their share of new car registrations, with the change on the month before. The Electric cars on the road section gives the number already on the road.`,
  },
  {
    question: "What is the difference between a BEV, a PHEV and a hybrid?",
    answer:
      "A battery electric vehicle (BEV) runs entirely on an electric motor and battery. A plug-in hybrid (PHEV) has an electric motor and a combustion engine, with a battery that can be charged externally. A hybrid (HEV) has both but cannot be plugged in.",
  },
  {
    question:
      "How many new cars are electric, petrol-electric or diesel-electric?",
    answer:
      "The New cars by fuel type section gives electric cars, petrol-electric and diesel-electric cars, their plug-in versions, and petrol and diesel cars as shares of the month's new car registrations. The summary under the electric share headline gives electric, petrol-electric and diesel-electric cars combined.",
  },
  {
    question: "Which COE category is an electric car in?",
    answer:
      "It depends on the car's power output. Electric cars with power up to 110kW fall under Category A, and those above 110kW under Category B.",
  },
  {
    question: "What incentives are there for electric cars in Singapore?",
    answer:
      "Incentives include rebates under the EV Early Adoption Incentive (EEAI), which covers cars registered up to 31 December 2026, and the Vehicular Emissions Scheme (VES), which gives a rebate or surcharge based on a vehicle's emissions. The VES bands section lists the bands most electric cars qualify for.",
  },
  {
    question: "How many public EV chargers are there in Singapore?",
    answer:
      "The Charging network section counts the public charging points nationwide. The EV charging page lists every public location with its price and availability, from LTA DataMall.",
  },
];
