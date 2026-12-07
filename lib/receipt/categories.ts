/** Same list as the categories table seed. Kept here so the AI and the form can use it without a query. */
export const CATEGORIES = [
  "Produce",
  "Meat and seafood",
  "Dry goods and spices",
  "Dairy and eggs",
  "Drinks",
  "Packaging and takeout",
  "Cleaning and supplies",
  "Kitchen equipment",
  "Repairs and maintenance",
  "Utilities",
  "Rent",
  "Fuel and delivery",
  "Marketing",
  "Software and phone",
  "Bank and card fees",
  "Office",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];
