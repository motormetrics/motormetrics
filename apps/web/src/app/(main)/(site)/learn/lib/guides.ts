// Guide page data for pSEO
// Each guide is 800-1200 words with Singapore-specific context

export interface Guide {
  slug: string;
  term: string;
  title: string;
  description: string;
  excerpt: string;
  content: string;
  relatedTerms: string[];
  relatedLinks: { label: string; href: string }[];
  /**
   * The page that works the guide's figure out for the reader, shown under the
   * guide's opening. Search AI answers already explain the term, so this is
   * the reason to click through.
   */
  tool?: { label: string; href: string; lede: string };
  lastUpdated: string;
}

export const GUIDES: Guide[] = [
  {
    slug: "coe",
    term: "COE",
    title: "What is COE? Singapore Certificate of Entitlement Guide",
    description:
      "A COE (Certificate of Entitlement) is the 10-year licence to own a vehicle in Singapore. Learn how COE bidding works, the 5 categories and what renewal costs.",
    excerpt:
      "The Certificate of Entitlement is Singapore's unique vehicle quota system that controls the number of vehicles on the road. Understanding how COE works is essential for anyone planning to buy a car in Singapore.",
    content: `## What is COE?

The **Certificate of Entitlement (COE)** is a quota licence required to register, own, and use a vehicle in Singapore. Introduced in 1990 under the Vehicle Quota System (VQS), it gives the holder the right to register, own, and use a vehicle for 10 years.

Singapore is one of the few countries in the world that requires a separate licence to own a car, in addition to a driving licence. This system helps the government control the vehicle population growth to manage traffic congestion and land use.

## How the COE Bidding System Works

COE prices are determined through an open bidding process conducted by the Land Transport Authority (LTA). Here's how it works:

### Bidding Schedule
- **Frequency**: Twice a month (1st and 3rd Monday)
- **Duration**: Each exercise runs for 3 working days
- **Results**: Announced on Wednesday afternoon

### The Bidding Process
1. You submit your bid through an authorised dealer or directly via OneMotoring
2. Bids can be revised upward during the exercise
3. At close, the Quota Premium (QP) in each category is set at $1 above the highest unsuccessful bid
4. All successful bidders pay the QP, not their actual bid amount

This is a **uniform-price auction**: everyone pays the same price regardless of how much they bid.

## The 5 COE Categories

| Category | Vehicle Type | Power/Engine Limit |
|----------|-------------|-------------------|
| **A** | Cars | Up to 1,600cc and 130bhp, or EVs up to 110kW |
| **B** | Cars | Above 1,600cc or 130bhp, or EVs above 110kW |
| **C** | Goods vehicles and buses | No limit |
| **D** | Motorcycles | No limit |
| **E** | Open (any vehicle) | No limit |

**Category E** is an open category that can be used for any vehicle type. It typically attracts the highest premiums because of its flexibility.

### Which Category Should You Choose?

For most car buyers, it comes down to Category A vs B:
- **Category A**: Smaller, more fuel-efficient cars: Toyota Corolla, Honda Civic base models, most EVs
- **Category B**: Larger, more powerful cars: BMW 3 Series, Mercedes C-Class, Tesla Model 3 Performance

If both categories have similar premiums, some buyers choose Category E for flexibility in case they want to transfer the COE to a different vehicle type later.

## Current COE Landscape

COE premiums fluctuate based on supply and demand. Key factors affecting prices:

- **Quota supply**: Determined by deregistrations + new quota allocation
- **Economic conditions**: During recessions, demand typically drops
- **New model launches**: Popular models can spike demand in specific categories
- **Speculation**: Some buyers time purchases based on expected price movements

Check our [COE premium history](/coe/results) page for the latest prices and trends.

## COE Renewal (PQP)

When your 10-year COE expires, you have two options:
1. **Deregister** the vehicle and claim any remaining PARF rebate
2. **Renew** the COE for another 5 or 10 years

Renewal costs are based on the **Prevailing Quota Premium (PQP)**: a moving average of recent COE prices in your category. See our [PQP Rates](/coe/pqp) page for current rates.

### Renewal Terms
- **10-year renewal**: Pay 100% of PQP
- **5-year renewal**: Pay 50% of PQP

Note: A car more than 10 years old gets no PARF rebate, so a renewed COE carries only a COE rebate from then on.

## Tips for COE Bidding

1. **Monitor trends**: Track prices over several months before deciding
2. **Factor in all costs**: COE is just one component: remember ARF, OMV, and other fees
3. **Paper bids**: Let your dealer handle bidding through a "paper bid" for convenience

## Frequently Asked Questions

### How long is a COE valid?
A COE is valid for 10 years from the date of registration. After that, you can renew it for another 5 or 10 years.

### Can I transfer my COE to another vehicle?
No, COEs are tied to the specific vehicle. However, Category E COEs offer flexibility during initial registration.

### What happens if my bid fails?
Your deposit is returned, and you can bid again in the next exercise.

## Related Terms

- [ARF](/learn/arf): Additional Registration Fee
- [PARF](/learn/parf): Preferential Additional Registration Fee
- [OMV](/learn/omv): Open Market Value
- [PQP](/learn/pqp): Prevailing Quota Premium`,
    relatedTerms: ["ARF", "PARF", "OMV", "PQP"],
    relatedLinks: [
      { label: "Bidding results", href: "/coe" },
      { label: "Premium history", href: "/coe/results" },
      { label: "PQP rates", href: "/coe/pqp" },
    ],
    lastUpdated: "2026-12-25",
  },
  {
    slug: "parf",
    term: "PARF",
    title: "What is PARF? Rebate Rates, Caps and How It Works",
    description:
      "PARF is the part of your ARF refunded when you deregister a car within 10 years. See LTA's rebate rates by car age, the caps and how the rebate is paid.",
    excerpt:
      "The Preferential Additional Registration Fee (PARF) rebate returns part of the ARF paid when a car is deregistered within its first 10 years. How much depends on the car's age and when its COE was obtained.",
    content: `## What is PARF?

The **Preferential Additional Registration Fee (PARF)** is a rebate you receive when deregistering a car that is not more than 10 years old. It returns a portion of the Additional Registration Fee (ARF) you paid when you first registered the car.

PARF was introduced to encourage vehicle owners to deregister their cars earlier, helping to maintain a younger and cleaner vehicle fleet in Singapore.

## How PARF is Calculated

PARF rebates are calculated as a percentage of the ARF paid at registration, decreasing each year. **Budget 2026** introduced significant changes to the rebate schedule.

### New PARF Rates (February 2026 onwards)

For cars registered with COEs from the second February 2026 bidding exercise:

| Vehicle Age | PARF Rebate | Cap |
|-------------|-------------|-----|
| Within 5 years | 30% of ARF | $30,000 |
| 6th year | 25% of ARF | $30,000 |
| 7th year | 20% of ARF | $30,000 |
| 8th year | 15% of ARF | $30,000 |
| 9th year | 10% of ARF | $30,000 |
| 10th year | 5% of ARF | $30,000 |

### Legacy PARF Rates (pre-February 2026)

For cars with COEs obtained up to the first February 2026 bidding exercise, the original rates still apply. The cap depends on when the COE was obtained: **$60,000** for COEs from the second February 2023 exercise onwards, and **no cap** for COEs obtained before that.

| Vehicle Age | PARF Rebate |
|-------------|-------------|
| Within 5 years | 75% of ARF |
| 6th year | 70% of ARF |
| 7th year | 65% of ARF |
| 8th year | 60% of ARF |
| 9th year | 55% of ARF |
| 10th year | 50% of ARF |

Once a car is more than 10 years old, **no PARF rebate is available**.

### Example: Legacy vs New Rates

For a car with **$100,000 ARF** deregistered at Year 5:

**Legacy (COE from Feb 2023 to Feb 2026)**: $100,000 × 75% = $75,000 → capped at **$60,000**

**New (Feb 2026+)**: $100,000 × 30% = $30,000 → **$30,000** (within cap)

The new structure significantly reduces PARF benefits, especially for high-ARF vehicles where the cap previously provided substantial rebates.

## PARF vs COE Rebate

When deregistering, you may receive two types of rebates:

| Rebate Type | Based On | Condition |
|-------------|----------|-----------|
| **PARF** | ARF paid | Car not more than 10 years old and never laid up |
| **COE Rebate** | Remaining COE value | Pro-rated based on months remaining |

A car kept past 10 years on a renewed COE gets only the COE rebate. See [PARF car vs COE car](/learn/parf-car-vs-coe-car) for how the two compare.

## How the Rebate Falls Each Year

The rate stays the same for the first 5 years. It then drops by 5 percentage points of the ARF each year until the car is 10. On a car with $40,000 ARF, each step is $2,000 less, under both the old and the new rates. Where a cap applies, the rebate stays at the cap until the percentage works out to less.

The COE rebate falls as well, as the time left on the COE runs down.

## The Deregistration Process

For a car that still qualifies for a PARF rebate, the order depends on what happens to it:

| Route | Steps |
|-------|-------|
| **Scrap it**, or store it for export | Bring the car to an LTA-appointed scrapyard or Export Processing Zone first, then deregister it on OneMotoring when you arrive |
| **Export it** directly | Deregister it on OneMotoring first, export the car, then upload the export documents within 1 month of deregistering |

A car cannot be used on the road once it is deregistered.

You then have 12 months to use the rebates: take them in cash, offset them against fees for another vehicle, or transfer them. If you apply for cash and have no GIRO refund account with LTA, it pays by PayNow within 14 working days.

## PARF for Electric Vehicles

EVs follow the same PARF rates. LTA works out the rebate on the ARF paid after incentives such as the Vehicular Emissions Scheme (VES) rebate, so an incentive at registration also lowers the PARF rebate later.

## Check Your PARF Value

Use our [PARF Calculator](/cars/parf) to estimate your vehicle's current PARF rebate based on registration date and ARF paid. To get LTA's exact figure, or to add the COE rebate on top, see [how to check your PARF rebate and deregistration value](/learn/check-parf-rebate).

## Frequently Asked Questions

### Can I get PARF if I renew my COE?
Not once the car is more than 10 years old, which is when most COEs are renewed. From then on only the COE rebate applies.

### Is PARF taxable?
No, PARF rebates are not considered taxable income in Singapore.

### How is PARF different from scrap value?
PARF is a government rebate. Scrap value is what scrapyards pay for the vehicle's materials. You receive both when scrapping a PARF-eligible car.

## Related Terms

- [ARF](/learn/arf): The fee PARF is calculated from
- [COE](/learn/coe): Certificate of Entitlement
- [OMV](/learn/omv): Determines your ARF
- [PQP](/learn/pqp): COE renewal cost
- [PARF car vs COE car](/learn/parf-car-vs-coe-car): How the two compare`,
    relatedTerms: ["Deregistration Value", "ARF", "COE", "OMV", "PQP"],
    relatedLinks: [
      { label: "PARF calculator", href: "/cars/parf" },
      { label: "Deregistrations", href: "/cars/deregistrations" },
    ],
    tool: {
      label: "PARF calculator",
      href: "/cars/parf",
      lede: "Enter your ARF, car age and COE left to estimate the PARF rebate.",
    },
    lastUpdated: "2026-12-25",
  },
  {
    slug: "check-parf-rebate",
    term: "Deregistration Value",
    title: "How to Check Your PARF Rebate and Deregistration Value",
    description:
      "Direct link to LTA's PARF/COE rebate enquiry on OneMotoring (Singpass login), or estimate yours with no login. Buyers and dealers can use an access code.",
    excerpt:
      "Your car's deregistration value is the PARF rebate plus the COE rebate you get back when you deregister it. You can check the exact figure on OneMotoring, or estimate it yourself from the ARF and COE premium you paid.",
    content: `## What is Deregistration Value?

A car's **deregistration value** (often called its "paper value") is the money you get back from the government when you deregister it:

**Deregistration value = PARF rebate + COE rebate**

- The **PARF rebate** returns part of the [ARF](/learn/arf) you paid at registration. It depends on the car's age and when its COE was obtained.
- The **COE rebate** returns the unused part of the COE premium you paid, pro-rated by the months left on the COE.

Scrap or export value is separate. It is what a scrapyard or exporter pays you for the car itself, on top of the rebates.

## How to Check Your PARF Rebate on OneMotoring

The exact figure comes from LTA. Use LTA's **Enquire PARF/COE Rebate for Registered Vehicle** e-service on [OneMotoring](https://onemotoring.lta.gov.sg/content/onemotoring/home/digitalservices/enquire-parf-coe-rebate-for-vehicles-not-yet-deregistered--requi.html) (login required):

1. Log in to OneMotoring with Singpass and request an **LTA access code** under Digital Services. Since 30 June 2025 the rebate enquiry asks for one.
2. Open the rebate enquiry and enter your **vehicle number** and the **access code**.
3. Enter the **date you plan to deregister**. The rebate falls as the car ages, so the date changes the answer.
4. The result shows your PARF rebate and COE rebate for that date.
5. Selling the car? Give the access code to the buyer, dealer or scrapyard so they can run the same enquiry.

## How to Calculate Deregistration Value Yourself

If you know the ARF and the COE premium you paid, you can estimate both rebates.

### Step 1: PARF rebate

Multiply the ARF paid by the rate for the car's age at deregistration, then apply the cap for when the COE was obtained:

| Age at deregistration | COE up to 1st Feb 2026 exercise | COE from 2nd Feb 2026 exercise |
|-----------------------|---------------------|--------------------------------|
| Not more than 5 years | 75% of ARF | 30% of ARF |
| Above 5 to 6 years | 70% of ARF | 25% of ARF |
| Above 6 to 7 years | 65% of ARF | 20% of ARF |
| Above 7 to 8 years | 60% of ARF | 15% of ARF |
| Above 8 to 9 years | 55% of ARF | 10% of ARF |
| Above 9 to 10 years | 50% of ARF | 5% of ARF |
| More than 10 years | Nil | Nil |

**Caps:**
- COE obtained before the 2nd bidding exercise of February 2023: **no cap**
- COE obtained from the 2nd February 2023 exercise to the 1st February 2026 exercise: **$60,000**
- COE obtained from the 2nd February 2026 exercise onwards: **$30,000**

### Step 2: COE rebate

**COE rebate = COE premium paid × unused months ÷ 120**

The unused period is counted in months, with leftover days as a fraction of a month. For a renewed COE, the rebate is based on the PQP you paid, pro-rated over the renewal period.

### Worked example

A car registered with a COE from March 2023, with **$40,000 ARF** and a **$100,000** COE premium, deregistered at **6 years and 3 months** (75 months used, 45 months left):

- **PARF rebate**: $40,000 × 65% = **$26,000** (under the $60,000 cap)
- **COE rebate**: $100,000 × 45 ÷ 120 = **$37,500**
- **Deregistration value**: $26,000 + $37,500 = **$63,500**

The same car with a COE from the 2nd February 2026 exercise would get $40,000 × 20% = $8,000 in PARF rebate instead.

Use the [PARF Calculator](/cars/parf) to work out your deregistration value, and to compare the PARF rebate under the old and new schedules.

## Who Gets a PARF Rebate?

A car qualifies only if it:

- Has **never been laid up**
- Is **not more than 10 years old** when deregistered
- Was **brand new** when registered (or an imported used car no more than 3 years old, registered after 1 September 2007)

A car kept past 10 years on a renewed COE gets no PARF rebate. Only the COE rebate applies.

## Using Your Rebates

After deregistering, you have **12 months** to use the rebates. You can:

- **Encash** them
- **Offset** them against taxes and fees when registering a new vehicle
- **Transfer** them to another party

If you deregister to export the car within 2 years of registration, the COE rebate is capped at 80%.

## Frequently Asked Questions

### Why is my PARF rebate lower than I expected?
The rate drops every year after year 5, and the cap depends on when the COE was obtained. Cars with COEs from the 2nd February 2026 exercise onwards get far lower rates and a $30,000 cap.

### Do I need my ARF to check my rebate?
Not for the OneMotoring enquiry, which shows the rebate directly. To work it out yourself you need the ARF paid, which is set from the car's [OMV](/learn/omv).

### Is the COE rebate paid if the car is over 10 years old?
Yes, if the COE has been renewed and still has unused months. The PARF rebate is nil after 10 years, but the COE rebate on the renewed COE still applies.

## Related Terms

- [PARF](/learn/parf): The rebate on your ARF
- [ARF](/learn/arf): The fee PARF is calculated from
- [COE](/learn/coe): Certificate of Entitlement
- [PQP](/learn/pqp): The price of renewing a COE`,
    relatedTerms: ["PARF", "ARF", "COE", "PQP"],
    relatedLinks: [
      { label: "PARF calculator", href: "/cars/parf" },
      { label: "Deregistrations", href: "/cars/deregistrations" },
    ],
    lastUpdated: "2026-12-25",
  },
  {
    slug: "parf-car-vs-coe-car",
    term: "PARF car vs COE car",
    title: "What is a PARF Car? PARF Car vs COE Car in Singapore",
    description:
      "A PARF car is still in its first 10 years and gets a PARF rebate when deregistered. A COE car runs on a renewed COE. Compare rebates, road tax and renewal.",
    excerpt:
      "In used-car listings, a PARF car is still in its first 10 years and a COE car runs on a renewed COE. They differ in what comes back when the car is deregistered and how long it can be kept. A COE car is usually more than 10 years old, so it also pays more road tax.",
    content: `## What is a PARF Car?

A **PARF car** is a car still in its first 10 years. If it is deregistered in that time, the owner gets a [PARF rebate](/learn/parf), which returns part of the [ARF](/learn/arf) paid at registration, and a COE rebate for the time left on the COE.

LTA pays the PARF rebate only if the car:

- Is **not more than 10 years old** when it is deregistered
- Was **new** when first registered here, or an imported used car not more than 3 years old at the time
- Has **never been laid up**, meaning taken off the road for a period with LTA's approval and no road tax paid

## What is a COE Car?

A **COE car** is a car whose COE has been **renewed**, so it is usually more than 10 years old. If it is deregistered before the renewed COE ends, the owner gets a COE rebate for the time left. Once the car is more than 10 years old, there is no PARF rebate.

The name is confusing because almost every car in Singapore has a COE. "PARF car" and "COE car" are used-car market terms. LTA's own pages say "PARF-eligible" and "renewed COE".

## PARF Car vs COE Car

| | PARF car | COE car |
|---|----------|---------|
| **Age** | Up to 10 years | Usually more than 10 years |
| **COE** | First 10-year COE | Renewed for 5 or 10 years by paying the [PQP](/learn/pqp) |
| **PARF rebate** | 5% to 75% of the ARF paid | None after 10 years |
| **COE rebate** | Based on the COE premium paid | Based on the PQP paid |
| **Road tax** | Usual rate | 10% to 50% more |
| **Inspection** | None under 3 years, then every 2 years | Every year |
| **When the COE ends** | Renew it or deregister the car | 10-year renewal: can be renewed again. 5-year renewal: the car must be deregistered |

The road tax surcharge and yearly inspection follow the car's age, not the COE. Both start once a car is more than 10 years old.

## How Much PARF Rebate is at Stake

The PARF rebate depends on the car's age and on when its COE was obtained. Budget 2026 cut the rates for COEs obtained from the second bidding exercise of February 2026. Cars with earlier COEs keep the older, higher rates.

For a car with $40,000 ARF, deregistered when it is more than 9 but not more than 10 years old:

| Car | PARF rebate |
|-----|-------------|
| **PARF car**, COE from before the 2nd February 2026 exercise | 50% of ARF: $20,000 |
| **PARF car**, COE from that exercise onwards | 5% of ARF: $2,000 |
| **COE car**, more than 10 years old | None |

LTA works out the rebate on the ARF paid after incentives such as the Vehicular Emissions Scheme (VES) rebate. The [PARF guide](/learn/parf) has the rates and caps for every age.

## Road Tax on a COE Car

Cars more than 10 years old pay a surcharge on top of the usual road tax. For a petrol car with a 1,600cc engine:

| Age of car | Surcharge | Road tax a year |
|------------|-----------|-----------------|
| Up to 10 years | None | $743 |
| More than 10 years | 10% | $817 |
| More than 11 years | 20% | $891 |
| More than 12 years | 30% | $966 |
| More than 13 years | 40% | $1,040 |
| More than 14 years | 50% | $1,114 |

These are estimates from LTA's road tax formula, rounded to the nearest dollar.

## When a Used Car Changes Hands

When a used car is sold, the road tax already paid and any PARF and COE rebates go with it to the new owner. Whoever owns the car when it is deregistered gets the rebates.

LTA's **Enquire Transfer Fee** service on OneMotoring shows a car's age, COE expiry date and PARF eligibility. The current owner has to provide an access code.

The 5-year renewal limit stays with the car when it is sold.

## Frequently Asked Questions

### Does a COE car get any money back when it is deregistered?
Yes, if its COE has not expired. The COE rebate is part of the PQP paid, for the time left on the renewed COE.

### Can a COE car be renewed again?
Yes, if its COE was renewed for 10 years. A car renewed for 5 years cannot be renewed again.

### Did Budget 2026 change anything for COE cars?
Not for their rebates. The change was to the PARF rebate, which cars more than 10 years old do not get.

### Does renewing the COE end the PARF rebate?
LTA's rule is about age: the car must be not more than 10 years old when it is deregistered. A COE is usually renewed at the 10-year mark, so in practice the rebate ends then. If you renewed earlier, check your car on OneMotoring.

## Sources

LTA OneMotoring: [PARF and COE rebates](https://onemotoring.lta.gov.sg/content/onemotoring/home/buying/rebates/parf-coe-rebate.html), [COE renewal](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/coe-renewal.html), [road tax](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/road-tax.html), [inspection](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/inspection.html), [deregistration](https://onemotoring.lta.gov.sg/content/onemotoring/home/selling-deregistering/deregister-a-vehicle.html) and [transfer of ownership](https://onemotoring.lta.gov.sg/content/onemotoring/home/selling-deregistering/transfer-ownership.html).

## Related Terms

- [PARF](/learn/parf): The rebate on your ARF
- [PQP](/learn/pqp): What it costs to renew a COE
- [ARF](/learn/arf): The fee the PARF rebate is based on
- [Deregistration value](/learn/check-parf-rebate): The PARF and COE rebates together`,
    relatedTerms: ["PARF", "PQP", "Deregistration Value"],
    relatedLinks: [
      { label: "PARF calculator", href: "/cars/parf" },
      { label: "PQP rates", href: "/coe/pqp" },
    ],
    tool: {
      label: "PARF calculator",
      href: "/cars/parf",
      lede: "Enter a PARF car's ARF, age and COE left to estimate its PARF and COE rebates.",
    },
    lastUpdated: "2026-12-25",
  },
  {
    slug: "arf",
    term: "ARF",
    title: "What is ARF? 2026 Tier Rates (100–320%)",
    description:
      "ARF is the tiered tax on a car's OMV at registration in Singapore. See LTA's current rates (100% to 320% since Feb 2023), worked examples and a calculator.",
    excerpt:
      "The Additional Registration Fee is a major component of car prices in Singapore. This tiered tax on vehicle value can add tens of thousands to your purchase:here's how it works.",
    content: `## What is ARF?

The **Additional Registration Fee (ARF)** is a tax levied when you first register a vehicle in Singapore. It's calculated based on the vehicle's Open Market Value (OMV) and uses a tiered rate structure designed to make luxury vehicles proportionally more expensive.

ARF is one of the largest cost components when buying a car in Singapore, often exceeding the COE premium for higher-value vehicles.

To work out the ARF for a specific car, use our [ARF Calculator](/cars/arf).

## ARF Tiers and Rates

The ARF uses a progressive 5-tier system (revised February 2023):

| OMV Range | ARF Rate |
|-----------|----------|
| First $20,000 | 100% |
| $20,001 – $40,000 | 140% |
| $40,001 – $60,000 | 190% |
| $60,001 – $80,000 | 250% |
| Above $80,000 | 320% |

The steeper rates at higher tiers mean luxury vehicles pay significantly more ARF relative to their OMV.

## ARF Calculation Examples

### Example 1: Budget Car (OMV $18,000)
- First $18,000 × 100% = **$18,000 ARF**
- Total ARF: **$18,000**

### Example 2: Mid-Range Car (OMV $35,000)
- First $20,000 × 100% = $20,000
- Next $15,000 × 140% = $21,000
- Total ARF: **$41,000**

### Example 3: Premium Car (OMV $55,000)
- First $20,000 × 100% = $20,000
- Next $20,000 × 140% = $28,000
- Next $15,000 × 190% = $28,500
- Total ARF: **$76,500**

### Example 4: Luxury Car (OMV $100,000)
- First $20,000 × 100% = $20,000
- Next $20,000 × 140% = $28,000
- Next $20,000 × 190% = $38,000
- Next $20,000 × 250% = $50,000
- Remaining $20,000 × 320% = $64,000
- Total ARF: **$200,000**

Notice how the ARF for the luxury car ($200,000) is double the OMV itself, due to the steep 320% top tier.

## Why ARF Matters

### 1. Major Cost Component
For a mid-range car, ARF often represents 30-40% of the total purchase price (excluding COE).

### 2. Affects PARF Rebate
When you deregister, your [PARF rebate](/learn/parf) is calculated as a percentage of the ARF paid. Higher ARF = higher potential PARF rebate.

### 3. Depreciation Calculation
Your car's depreciation is heavily influenced by ARF:
- **High OMV car**: Steeper depreciation due to higher ARF loss
- **Low OMV car**: Flatter depreciation curve

### 4. Resale Value
Since PARF decreases each year, ARF indirectly affects your car's resale value.

## ARF for Different Vehicle Types

### Electric Vehicles (EVs)
EVs follow the same ARF structure. However, EVs often have higher OMV due to battery costs, resulting in higher ARF. Two government rebates help offset this: the EV Early Adoption Incentive (EEAI), for cars registered up to 31 December 2026, and the Vehicular Emissions Scheme (VES), for cars registered up to 31 December 2027.

### Motorcycles
Motorcycles also pay ARF, but the rates are much lower:
- First $5,000: 15%
- Above $5,000: 50%

### Commercial Vehicles
Goods vehicles and buses have different ARF structures aligned with their vehicle categories.

## Historical Context

The tiered ARF system has evolved significantly:

| Year | Change |
|------|--------|
| 2013 | Introduced tiered structure (previously 100% flat rate) |
| 2018 | Rates increased for higher tiers |
| 2022 | New 220% top tier for OMV above $80,000 (**pre-Feb 2023, no longer applies**) |
| 2023 | Current: 100/140/190/250/320% on $20,000 OMV bands, 320% above $80,000 |

The February 2023 revision introduced steeper tiers to moderate demand for luxury vehicles while keeping entry-level cars more accessible.

## ARF vs COE: What's the Difference?

| Aspect | ARF | COE |
|--------|-----|-----|
| **Based on** | Vehicle value (OMV) | Market bidding |
| **Paid to** | Government (tax) | LTA (quota licence) |
| **Refundable** | Yes, via PARF rebate | Yes, pro-rated on deregistration |
| **Affects** | Vehicle depreciation | Right to own vehicle |

Both are one-time fees paid at registration, but they serve different purposes.

## Minimising ARF Impact

1. **Choose lower-OMV models**: The tiered structure punishes high OMV exponentially
2. **Consider parallel imports**: Sometimes have lower OMV assessments
3. **Factor PARF into TCO**: Higher ARF means higher potential rebate
4. **Time your deregistration**: Maximise PARF recovery

## Checking Your Vehicle's ARF

The ARF is shown on your vehicle registration documents. You can also:
- Check via OneMotoring with your vehicle number
- Ask the dealer during purchase
- Calculate from OMV using the tiers above, or with our [ARF Calculator](/cars/arf)

## Frequently Asked Questions

### Is ARF refundable?
Yes, partially. When you deregister within 10 years, you receive a PARF rebate. For COEs obtained from the second February 2026 bidding exercise, it is 5-30% of ARF depending on vehicle age, capped at $30,000. Cars with earlier COEs keep the legacy rates of 50-75% of ARF. See [PARF](/learn/parf) for the full schedule.

### Why does Singapore have ARF?
ARF serves multiple purposes: revenue generation, controlling vehicle population, and ensuring car ownership costs reflect usage of limited road space.

### Can I avoid paying ARF?
No, ARF is mandatory for all new vehicle registrations in Singapore. There are no exemptions for private vehicles.

## Related Terms

- [OMV](/learn/omv): The value ARF is calculated from
- [PARF](/learn/parf): Rebate based on ARF
- [COE](/learn/coe): The other major registration cost`,
    relatedTerms: ["OMV", "PARF", "COE"],
    relatedLinks: [
      { label: "ARF calculator", href: "/cars/arf" },
      { label: "PARF calculator", href: "/cars/parf" },
      { label: "New registrations", href: "/cars" },
    ],
    tool: {
      label: "ARF calculator",
      href: "/cars/arf",
      lede: "Enter a car's OMV to see its ARF, band by band.",
    },
    lastUpdated: "2026-12-25",
  },
  {
    slug: "omv",
    term: "OMV",
    title: "What is OMV? How It Sets Your ARF and PARF",
    description:
      "OMV (Open Market Value) is a car's price before Singapore taxes, assessed by Singapore Customs. Learn what OMV includes and how it sets your ARF and PARF.",
    excerpt:
      "The Open Market Value is the foundation of Singapore's car tax system. This Customs-assessed value determines your ARF, PARF potential, and significantly impacts the total price you pay for a car.",
    content: `## What is OMV?

The **Open Market Value (OMV)** is the price of a vehicle before any Singapore-specific taxes are applied. It's assessed by Singapore Customs and represents what the car would cost in a free market without duties or taxes.

OMV is crucial because it determines your [ARF (Additional Registration Fee)](/learn/arf), which in turn affects your [PARF rebate](/learn/parf) when you eventually deregister.

## What's Included in OMV?

Singapore Customs includes the following in the OMV assessment:

### Included in OMV
- Purchase price of the vehicle
- Freight and insurance costs (CIF)
- All accessories and modifications
- Commission paid to buying agents
- Royalties and licence fees

### Not Included in OMV
- Singapore duties and taxes (ARF, COE, GST)
- Registration fees
- Dealer markup and profit margin
- Extended warranties (if optional)

## How is OMV Determined?

Singapore Customs uses several methods:

### 1. Transaction Value Method
The actual price paid for the vehicle, adjusted for:
- Currency exchange rates
- Transport costs to Singapore
- Insurance

This is the most common method for new cars imported by authorised dealers.

### 2. Comparable Sales Method
For parallel imports or used vehicles, Customs may reference similar transactions:
- Same make and model
- Similar specifications
- Recent import records

### 3. Residual Method
When other methods aren't applicable, Customs determines value based on:
- Manufacturing costs
- Typical profit margins
- Market research

## OMV for Different Import Types

### Authorised Dealer (AD) Cars
- OMV is typically well-documented
- Based on official invoices from manufacturers
- Generally consistent across same models

### Parallel Import (PI) Cars
- OMV may vary between importers
- Can sometimes be lower due to sourcing from different markets
- Subject to more scrutiny from Customs

### Used/Second-hand Imports
- OMV assessed based on current market value
- Depreciation factors may apply
- Can vary significantly based on condition and mileage

## OMV Impact on Total Car Cost

Let's see how OMV cascades through the cost structure:

### Example: Car with $30,000 OMV

| Component | Calculation | Amount |
|-----------|-------------|--------|
| OMV | Base value | $30,000 |
| ARF | 100% of first $20k + 140% of $10k | $34,000 |
| Excise Duty | 20% of OMV | $6,000 |
| GST | 9% of (OMV + Excise) | $3,240 |
| **Subtotal (before COE)** | | **$73,240** |
| COE (Category A, example) | Market rate | ~$100,000 |
| **Total** | | **~$173,240** |

A $30,000 car becomes over $170,000 after taxes and COE. The OMV is just the starting point!

## Strategies for Lower OMV

### 1. Choose Base Models
Higher trim levels with more features have higher OMV:
- Navigation systems
- Premium audio
- Larger wheels
- Performance packages

Each adds to the OMV and thus to your ARF.

### 2. Consider Different Variants
The same car from different markets may have different OMV:
- Japan-spec vs Europe-spec
- Regional variants with different equipment

### 3. Understand What's "Optional"
Factory options increase OMV. Dealer-installed accessories (fitted in Singapore) typically don't.

## OMV Trends

OMV has been affected by several factors:

| Factor | Impact on OMV |
|--------|---------------|
| Electric vehicles | Higher due to battery costs |
| Supply chain issues | Increased during chip shortage |
| Currency fluctuations | EUR/USD rates affect European cars |
| Advanced tech | More ADAS features = higher OMV |

## Checking a Car's OMV

### Before Purchase
- Ask the dealer for the OMV
- Compare with similar models
- Check if it seems reasonable for the variant

### For Registered Vehicles
- Check vehicle registration documents
- Query via OneMotoring
- Request from LTA if needed

## OMV for EVs

Electric vehicles typically have higher OMV than comparable ICE cars because:
- Battery packs are expensive
- EV-specific components add cost
- Advanced power electronics

However, government rebates on the ARF help offset the higher OMV.

## Frequently Asked Questions

### Can I dispute the OMV?
Yes, you can appeal to Singapore Customs if you believe the assessment is incorrect. You'll need supporting documentation.

### Does OMV include shipping costs?
Yes, OMV is based on CIF (Cost, Insurance, Freight) value: the landed cost before Singapore taxes.

### Why is OMV different for same model?
Variants, options, import source, and assessment timing can all cause OMV differences for the same model.

### Is OMV the same as the "paper value"?
Not exactly. Paper value for loans/insurance may differ from OMV as it includes other factors.

## Related Terms

- [ARF](/learn/arf): Calculated from OMV
- [PARF](/learn/parf): Indirectly based on OMV via ARF
- [COE](/learn/coe): Separate from OMV-based taxes`,
    relatedTerms: ["ARF", "PARF", "COE"],
    relatedLinks: [
      { label: "PARF calculator", href: "/cars/parf" },
      { label: "New registrations", href: "/cars" },
    ],
    tool: {
      label: "ARF calculator",
      href: "/cars/arf",
      lede: "Enter a car's OMV to see the ARF it pays.",
    },
    lastUpdated: "2026-12-25",
  },
  {
    slug: "pqp",
    term: "PQP",
    title: "COE Renewal in Singapore: PQP, Cost and How to Renew",
    description:
      "How to renew your COE in Singapore: what you pay (PQP), 5-year and 10-year terms, when to renew, late fees and what changes after renewal, from LTA's rules.",
    excerpt:
      "When a car's 10-year COE ends, you can deregister the car or renew the COE by paying the Prevailing Quota Premium (PQP). This guide sets out LTA's rules on cost, timing and what changes after renewal.",
    content: `## How COE Renewal Works

A COE lets you use a car for 10 years. When it ends, you have two choices:
1. **Deregister** the car and claim any rebate due
2. **Renew** the COE for 5 or 10 years by paying the **Prevailing Quota Premium (PQP)**

There is no bidding for a renewal. LTA publishes the PQP and you pay that amount.

## What You Pay

The PQP is the average of the Quota Premiums in your car's COE category over the last three months in which bidding was held. It changes every month.

| Renewal term | Cost | When it ends |
|--------------|------|--------------|
| **10 years** | Full PQP | Can be renewed again |
| **5 years** | Half the PQP, rounded up to the nearest dollar | Cannot be renewed again: the car must be deregistered |

For example, at a PQP of $100,000, a 10-year renewal costs $100,000 and a 5-year renewal costs $50,000.

A car registered with a Category E COE renews under the car's own category, so it pays the Category A or Category B PQP. The [PQP rates](/coe/pqp) page has this month's figures.

## When to Renew

Which PQP you pay depends on the date you renew and the date your COE expires. A month's PQP is known once the second bidding exercise of the month before has closed.

| When you renew | PQP you pay | What happens to the old COE |
|----------------|-------------|-----------------------------|
| **Early, with the PQP of the month before expiry** | The month before the expiry month | Its unused part is forfeited; the new COE starts on the 1st of the expiry month |
| **With the expiry month's PQP** | The expiry month | Runs to its last day; the new COE starts the day after |
| **Up to 1 month after expiry** | The expiry month, plus a late fee | Already expired |

For a COE that expires in August, you can pay the July PQP from the Friday after the second June exercise to the end of July. You can pay the August PQP from the Friday after the second July exercise to the expiry date. Public holidays can move these dates.

LTA does not give an earliest date for renewing. If you want to renew sooner than this, check on OneMotoring which PQP applies.

## Late Renewal

When a COE expires, the car is automatically deregistered and cannot be used on the road until the COE is renewed. You have 1 month from the expiry date to renew with a late fee:

| Private car engine capacity | Late fee |
|-----------------------------|----------|
| Up to 1,000cc | $50 |
| 1,001cc to 1,600cc | $100 |
| 1,601cc to 2,000cc | $150 |
| 2,001cc to 3,000cc | $200 |
| Above 3,000cc | $250 |

Company cars pay $250. If the COE is not renewed within that month, LTA requires the car to be disposed of immediately.

## How to Renew

1. **Check the expiry date** and COE category of your car on OneMotoring
2. **Check which PQP applies** to your dates, using the table above
3. **Choose the term**: 5 or 10 years
4. **Renew online** at OneMotoring, any time except midnight to 6am
5. **Pay** by eNETS Debit, or by PayNow if the PQP is above $100,000

Banks set a daily eNETS limit, by default between $3,000 and $20,000 depending on the bank. It can be raised to $100,000 through the bank, so check it before you pay.

## What Changes After Renewal

**PARF rebate**: LTA pays it only for a car that is not more than 10 years old when it is deregistered. A car kept past its first 10 years gets none. See [PARF car vs COE car](/learn/parf-car-vs-coe-car).

**COE rebate**: if you deregister before the renewed COE ends, you get back part of the PQP you paid, for the time left.

**Road tax**: cars more than 10 years old pay a surcharge on top of the usual road tax:

| Age of car | Surcharge |
|------------|-----------|
| More than 10 years | 10% |
| More than 11 years | 20% |
| More than 12 years | 30% |
| More than 13 years | 40% |
| More than 14 years | 50% |

The calculator on the [PQP rates](/coe/pqp) page estimates the cost of a 5-year and a 10-year renewal for your car, and the PARF rebate if you deregister by the expiry date instead. These are estimates, not a recommendation.

## Frequently Asked Questions

### Do I need to bid to renew my COE?
No. You pay the PQP, which LTA publishes for each month.

### Can I renew again after a 5-year renewal?
No. For cars, a 5-year renewal can be used only once, and the car must be deregistered when it ends. There is no limit on 10-year renewals.

### Why is the PQP different from the latest COE price?
The PQP is an average of the last three months, so it follows COE prices with a delay. It can be above or below the latest result.

### Does this apply to other vehicles?
The PQP, the timing and the 1-month limit do. The terms differ: goods vehicles and buses can take a 5-year renewal more than once, up to their statutory lifespan.

## Sources

LTA OneMotoring: [COE renewal](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/coe-renewal.html), [PARF and COE rebates](https://onemotoring.lta.gov.sg/content/onemotoring/home/buying/rebates/parf-coe-rebate.html) and [road tax](https://onemotoring.lta.gov.sg/content/onemotoring/home/owning/ongoing-car-costs/road-tax.html). Check your own dates and fees on OneMotoring before you pay.

## Related Terms

- [COE](/learn/coe): The certificate you are renewing
- [PARF](/learn/parf): The rebate for deregistering within 10 years
- [ARF](/learn/arf): The fee the PARF rebate is based on`,
    relatedTerms: ["COE", "PARF", "ARF"],
    relatedLinks: [
      { label: "PQP rates", href: "/coe/pqp" },
      { label: "Premium history", href: "/coe/results" },
    ],
    tool: {
      label: "PQP rates",
      href: "/coe/pqp",
      lede: "See this month's PQP for Category A and B, and estimate what your renewal would cost.",
    },
    lastUpdated: "2026-12-25",
  },
];

export function getGuideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

export function getAllGuideSlugs(): string[] {
  return GUIDES.map((guide) => guide.slug);
}

export interface GuideTopic {
  id: string;
  title: string;
  caption: string;
  slugs: string[];
}

/** The topics the index groups the guides under, in the order it lists them. */
export const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: "coe-and-renewal",
    title: "COE and renewal",
    caption:
      "How the quota licence is bid for, and what it costs to keep a car on the road after 10 years.",
    slugs: ["coe", "pqp"],
  },
  {
    id: "car-taxes-and-rebates",
    title: "Car taxes and rebates",
    caption:
      "What is added to a car's value at registration, and what comes back when it is deregistered early.",
    slugs: ["parf", "check-parf-rebate", "parf-car-vs-coe-car", "arf", "omv"],
  },
];

/**
 * The guides under each topic, in the order the guides are listed. A guide
 * no topic names lands under the last, so a new guide is never left off the
 * index.
 */
export function groupGuidesByTopic(
  guides: Guide[] = GUIDES,
  topics: GuideTopic[] = GUIDE_TOPICS,
): { topic: GuideTopic; guides: Guide[] }[] {
  const lastIndex = topics.length - 1;

  return topics
    .map((topic, index) => ({
      topic,
      guides: guides.filter((guide) => {
        const topicIndex = topics.findIndex(({ slugs }) =>
          slugs.includes(guide.slug),
        );
        return topicIndex === -1 ? index === lastIndex : topicIndex === index;
      }),
    }))
    .filter(({ guides: grouped }) => grouped.length > 0);
}

/** Words a minute, for the reading estimate the guide cards and heads carry. */
const WORDS_PER_MINUTE = 200;

/**
 * Reading estimate for a guide, derived from its own body rather than stored
 * alongside it — the figure would otherwise drift every time a guide is edited.
 */
export function getReadingMinutes(content: string): number {
  const words = content.trim().split(/\s+/).length;

  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export interface GuideHeading {
  id: string;
  title: string;
}

/**
 * The `##` headings of a guide, for the sidebar contents.
 *
 * The ids are slugged the way `rehype-slug` slugs the rendered markdown, so the
 * links land on the headings the article actually renders.
 */
export function getGuideHeadings(content: string): GuideHeading[] {
  const headings: GuideHeading[] = [];
  const pattern = /^## (.+)$/gm;

  let match = pattern.exec(content);
  while (match !== null) {
    const title = match[1].trim();
    headings.push({
      id: title
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .replace(/\s+/g, "-"),
      title,
    });
    match = pattern.exec(content);
  }

  return headings;
}
