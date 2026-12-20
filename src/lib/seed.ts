export const DEFAULT_SETTINGS: Record<string, string> = {
  restaurant_name: 'SmartProZen Kitchen',
  tagline: 'Fresh food, fast delivery',
  hero_title: 'Good food. Great mood.',
  hero_subtitle: 'Hand-crafted burgers, biryani, pizza and grills made fresh to order. Delivered hot to your door or ready for pickup.',
  about:
    'SmartProZen Kitchen is a family-run kitchen in Chattogram. We cook every dish to order with fresh local ingredients, bold spices and a lot of care.',
  phone: '+880 1700 000 000',
  email: 'hello@smartprozen.com',
  address: 'House 12, Road 2, Khulshi, Chattogram 4225',
  opening_hours: 'Every day · 11:00 AM – 11:00 PM',
  currency: '\u09f3',
  delivery_fee: '60',
  free_delivery_over: '1500',
  min_order: '200',
  is_open: '1',
  online_ordering: '1',
  announcement: 'Free delivery on orders over \u09f31,500',
  storefront_mode: 'transactional',
  facebook: 'https://facebook.com/',
  instagram: 'https://instagram.com/',
};

export const SEED_CATEGORIES = [
  { name: 'Starters', icon: '\ud83e\udd57', description: 'Small bites to start the meal', sortOrder: 1 },
  { name: 'Burgers', icon: '\ud83c\udf54', description: 'Stacked, juicy and made to order', sortOrder: 2 },
  { name: 'Biryani & Rice', icon: '\ud83c\udf5b', description: 'Aromatic rice cooked the traditional way', sortOrder: 3 },
  { name: 'Pizza', icon: '\ud83c\udf55', description: 'Stone-baked with stretchy cheese', sortOrder: 4 },
  { name: 'Grill & Kabab', icon: '\ud83c\udf62', description: 'Charcoal grilled favourites', sortOrder: 5 },
  { name: 'Desserts', icon: '\ud83c\udf70', description: 'Sweet endings for every meal', sortOrder: 6 },
  { name: 'Drinks', icon: '\ud83e\udd64', description: 'Chilled drinks and fresh juices', sortOrder: 7 },
];

// slug, category, name, description, price, costPrice, emoji, badge, veg, featured, sortOrder
export const SEED_ITEMS: Array<{
  category: string;
  name: string;
  description: string;
  price: number;
  costPrice: number;
  image: string;
  badge: string;
  isVeg?: boolean;
  featured?: boolean;
  sortOrder: number;
}> = [
  { category: 'starters', name: 'Chicken Samosa (2 pcs)', description: 'Crispy pastry filled with spiced chicken and herbs, served with tamarind chutney.', price: 120, costPrice: 45, image: '\ud83e\udd5f', badge: '', sortOrder: 1 },
  { category: 'starters', name: 'Chilli Garlic Prawns', description: 'Juicy prawns tossed in chilli, garlic and spring onion.', price: 420, costPrice: 220, image: '\ud83c\udf64', badge: 'Spicy', sortOrder: 2 },
  { category: 'starters', name: 'Loaded Nachos', description: 'Crunchy tortilla chips with cheese sauce, salsa, jalapeños and olives.', price: 320, costPrice: 140, image: '\ud83e\uddc0', badge: '', isVeg: true, sortOrder: 3 },
  { category: 'starters', name: 'Soup of the Day', description: 'Ask for today\u2019s freshly made soup, served with garlic bread.', price: 180, costPrice: 60, image: '\ud83c\udf72', badge: '', sortOrder: 4 },
  { category: 'burgers', name: 'Classic Beef Burger', description: 'Flame-grilled beef patty, cheddar, lettuce, tomato and house sauce in a toasted bun.', price: 380, costPrice: 170, image: '\ud83c\udf54', badge: 'Popular', featured: true, sortOrder: 1 },
  { category: 'burgers', name: 'Crispy Chicken Burger', description: 'Crunchy fried chicken fillet with coleslaw and mayo.', price: 350, costPrice: 150, image: '\ud83c\udf57', badge: 'Popular', featured: true, sortOrder: 2 },
  { category: 'burgers', name: 'Spicy Zinger Burger', description: 'Extra hot crispy chicken fillet with jalapeños and chipotle sauce.', price: 390, costPrice: 165, image: '\ud83c\udf36\ufe0f', badge: 'Spicy', sortOrder: 3 },
  { category: 'burgers', name: 'Mushroom Swiss Burger', description: 'Beef patty with sauteed mushrooms and melted Swiss cheese.', price: 440, costPrice: 200, image: '\ud83c\udf44', badge: 'New', sortOrder: 4 },
  { category: 'burgers', name: 'Veggie Delight Burger', description: 'Spiced chickpea and vegetable patty with fresh salad and yogurt sauce.', price: 300, costPrice: 110, image: '\ud83e\udd6c', badge: 'Veg', isVeg: true, sortOrder: 5 },
  { category: 'biryani-rice', name: 'Chicken Dum Biryani', description: 'Long-grain basmati rice layered with marinated chicken and slow-cooked on dum.', price: 360, costPrice: 150, image: '\ud83c\udf5b', badge: 'Popular', featured: true, sortOrder: 1 },
  { category: 'biryani-rice', name: 'Beef Kacchi Biryani', description: 'Traditional mutton-style kacchi with tender beef, potato and aromatic spices.', price: 520, costPrice: 260, image: '\ud83c\udf58', badge: 'Chef\u2019s pick', featured: true, sortOrder: 2 },
  { category: 'biryani-rice', name: 'Prawn Fried Rice', description: 'Wok-fried rice with prawns, egg and seasonal vegetables.', price: 420, costPrice: 200, image: '\ud83c\udf5a', badge: '', sortOrder: 3 },
  { category: 'biryani-rice', name: 'Vegetable Pulao', description: 'Fragrant rice with mixed vegetables, cashew and raisins.', price: 280, costPrice: 100, image: '\ud83e\udd55', badge: 'Veg', isVeg: true, sortOrder: 4 },
  { category: 'pizza', name: 'Margherita Pizza', description: 'Tomato sauce, mozzarella and fresh basil on a hand-tossed base.', price: 450, costPrice: 180, image: '\ud83c\udf55', badge: 'Veg', isVeg: true, sortOrder: 1 },
  { category: 'pizza', name: 'Pepperoni Pizza', description: 'Loaded with beef pepperoni and extra mozzarella.', price: 620, costPrice: 280, image: '\ud83c\udf55', badge: 'Popular', featured: true, sortOrder: 2 },
  { category: 'pizza', name: 'BBQ Chicken Pizza', description: 'Grilled chicken, red onion, capsicum and smoky BBQ sauce.', price: 650, costPrice: 300, image: '\ud83c\udf55', badge: '', sortOrder: 3 },
  { category: 'pizza', name: 'Tandoori Chicken Pizza', description: 'Spiced tandoori chicken, onion and mint drizzle.', price: 680, costPrice: 310, image: '\ud83c\udf55', badge: 'Spicy', sortOrder: 4 },
  { category: 'grill-kabab', name: 'Chicken Tikka (6 pcs)', description: 'Charcoal-grilled chicken pieces marinated in yogurt and spices.', price: 480, costPrice: 220, image: '\ud83c\udf62', badge: '', sortOrder: 1 },
  { category: 'grill-kabab', name: 'Beef Seekh Kabab', description: 'Minced beef kababs with green chilli, coriander and lemon.', price: 520, costPrice: 250, image: '\ud83e\udd69', badge: 'Spicy', sortOrder: 2 },
  { category: 'grill-kabab', name: 'Mixed Grill Platter', description: 'Chicken tikka, seekh kabab, grilled vegetables, naan and chutney.', price: 980, costPrice: 480, image: '\ud83c\udf7d\ufe0f', badge: 'Chef\u2019s pick', featured: true, sortOrder: 3 },
  { category: 'grill-kabab', name: 'Grilled Pomfret', description: 'Whole pomfret grilled with garlic butter and herbs.', price: 850, costPrice: 420, image: '\ud83d\udc1f', badge: '', sortOrder: 4 },
  { category: 'desserts', name: 'Molten Chocolate Cake', description: 'Warm chocolate cake with a gooey centre and vanilla ice cream.', price: 260, costPrice: 90, image: '\ud83c\udf6b', badge: 'Popular', isVeg: true, sortOrder: 1 },
  { category: 'desserts', name: 'Mango Cheesecake', description: 'Creamy cheesecake with fresh seasonal mango.', price: 280, costPrice: 110, image: '\ud83e\udd6d', badge: '', isVeg: true, sortOrder: 2 },
  { category: 'desserts', name: 'Firni', description: 'Classic slow-cooked rice pudding in a clay bowl.', price: 150, costPrice: 50, image: '\ud83c\udf6e', badge: '', isVeg: true, sortOrder: 3 },
  { category: 'drinks', name: 'Fresh Mango Lassi', description: 'Chilled yogurt drink blended with ripe mango.', price: 180, costPrice: 60, image: '\ud83e\udd64', badge: '', isVeg: true, sortOrder: 1 },
  { category: 'drinks', name: 'Iced Lemon Tea', description: 'Fresh brewed tea with lemon and a hint of mint.', price: 140, costPrice: 40, image: '\ud83c\udf79', badge: '', isVeg: true, sortOrder: 2 },
  { category: 'drinks', name: 'Cold Coffee', description: 'Chilled coffee blended with milk and a scoop of ice cream.', price: 220, costPrice: 70, image: '\u2615', badge: '', isVeg: true, sortOrder: 3 },
  { category: 'drinks', name: 'Mineral Water (500ml)', description: 'Chilled bottled mineral water.', price: 40, costPrice: 20, image: '\ud83d\udca7', badge: '', isVeg: true, sortOrder: 4 },
];

export const SEED_INVENTORY = [
  { name: 'Chicken Breast', unit: 'kg', stockQty: 24, reorderLevel: 8, unitCost: 420 },
  { name: 'Beef', unit: 'kg', stockQty: 15, reorderLevel: 5, unitCost: 850 },
  { name: 'Basmati Rice', unit: 'kg', stockQty: 40, reorderLevel: 10, unitCost: 190 },
  { name: 'Pizza Dough', unit: 'pcs', stockQty: 60, reorderLevel: 20, unitCost: 35 },
  { name: 'Mozzarella Cheese', unit: 'kg', stockQty: 9, reorderLevel: 3, unitCost: 980 },
  { name: 'Burger Buns', unit: 'pcs', stockQty: 80, reorderLevel: 24, unitCost: 18 },
  { name: 'Cooking Oil', unit: 'L', stockQty: 28, reorderLevel: 8, unitCost: 210 },
  { name: 'Chicken Eggs', unit: 'pcs', stockQty: 120, reorderLevel: 36, unitCost: 12 },
  { name: 'Fresh Vegetables', unit: 'kg', stockQty: 18, reorderLevel: 6, unitCost: 90 },
  { name: 'Soft Drinks', unit: 'pcs', stockQty: 96, reorderLevel: 24, unitCost: 25 },
];

export const SEED_SUPPLIERS = [
  { name: 'Fresh Farm Foods', contactPerson: 'Rashedul Islam', phone: '+880 1711 111111', email: 'sales@freshfarm.example', address: 'Khatunganj, Chattogram', notes: 'Vegetables and eggs. Delivers every morning.' },
  { name: 'Dhaka Meat House', contactPerson: 'Kamal Hossain', phone: '+880 1722 222222', email: 'orders@meathouse.example', address: 'Agrabad, Chattogram', notes: 'Chicken and beef. Order one day ahead.' },
  { name: 'Ocean Pack Trading', contactPerson: 'Nazia Sultana', phone: '+880 1733 333333', email: 'hello@oceanpack.example', address: 'Fishery Ghat, Chattogram', notes: 'Packaging, drinks and dry goods.' },
];
