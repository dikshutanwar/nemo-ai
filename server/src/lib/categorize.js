// Keyword-based categoriser for transaction descriptions (Indian merchants first).
// Used for the offline statement parser and as a sanity net for AI output.
const RULES = [
  ['salary', /\b(salary|sal cr|payroll|wages)\b/i],
  ['housing', /\b(rent|landlord|maintenance|society|housing)\b/i],
  ['groceries', /\b(bigbasket|blinkit|zepto|grofers|dmart|grocery|supermarket|reliance fresh|more retail|instamart|jiomart)\b/i],
  ['dining', /\b(swiggy|zomato|restaurant|cafe|coffee|starbucks|dominos|pizza|mcdonald|kfc|burger|eatsure)\b/i],
  ['transport', /\b(uber|ola|rapido|metro|irctc|petrol|fuel|hpcl|bpcl|iocl|indian oil|fastag|parking|redbus|indigo|air india)\b/i],
  ['subscriptions', /\b(netflix|spotify|hotstar|prime video|amazon prime|youtube premium|apple\.com|icloud|google one|zee5|sonyliv|jiocinema|subscription)\b/i],
  ['utilities', /\b(electricity|bescom|msedcl|tata power|adani elec|bses|water bill|gas|indane|broadband|airtel|jio|vodafone|vi postpaid|bsnl|recharge|dth|tata play)\b/i],
  ['healthcare', /\b(apollo|pharmacy|medplus|1mg|pharmeasy|netmeds|hospital|clinic|diagnostic|practo|health)\b/i],
  ['shopping', /\b(amazon|flipkart|myntra|ajio|nykaa|meesho|decathlon|ikea|croma|reliance digital|lifestyle|shoppers stop|zara|h&m)\b/i],
  ['entertainment', /\b(bookmyshow|pvr|inox|cinema|steam|playstation|gaming|concert)\b/i],
  ['debt', /\b(emi|loan|credit card payment|cc payment|bajaj fin|home loan|repayment)\b/i],
];

export function categorize(description, type = 'expense') {
  for (const [category, re] of RULES) {
    if (re.test(description)) {
      if (type === 'income') return category === 'salary' ? 'salary' : 'other';
      if (category !== 'salary') return category;
    }
  }
  if (type === 'income') {
    if (/\b(interest|dividend|mutual fund|mf redemption)\b/i.test(description)) return 'investments';
    if (/\b(upwork|fiverr|freelance|invoice|consult)\b/i.test(description)) return 'freelance';
    return 'other';
  }
  return 'other';
}
