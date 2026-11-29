// Demo seed data: 30 products, 10 customers, 2 distributors.
// Product: [name_en, name_hi, aliases, unit, pack_size, price, stock, reorder_level, reorder_qty, distributorIndex]
export const SEED_PRODUCTS = [
  ['Aashirvaad Atta 1kg', 'आशीर्वाद आटा 1 किलो', ['atta', 'aata', 'aashirvaad', 'आटा', 'आशीर्वाद'], 'kg', 1, 55, 40, 10, 20, 1],
  ['Parle-G', 'पारले-जी', ['parle', 'parle g', 'parle ji', 'parleg', 'पारले', 'पारले जी', 'पार्ले जी', 'पारलेजी'], 'pc', 1, 10, 120, 24, 96, 0],
  ['Parle Monaco', 'पारले मोनाको', ['monaco', 'मोनाको'], 'pc', 1, 10, 30, 10, 48, 0],
  ['Amul Doodh 500ml', 'अमूल दूध 500 मि.ली.', ['doodh', 'dudh', 'milk', 'amul doodh', 'amul milk', 'दूध', 'अमूल दूध'], 'l', 0.5, 28, 15, 6, 24, 1],
  ['Maggi', 'मैगी', ['maggi', 'maggie', 'magi', 'मैगी', 'मेगी', 'मैगी नूडल्स'], 'pc', 1, 14, 6, 10, 96, 0],
  ['Tata Salt 1kg', 'टाटा नमक 1 किलो', ['namak', 'salt', 'tata salt', 'नमक'], 'kg', 1, 28, 25, 8, 24, 1],
  ['Fortune Oil 1L', 'फॉर्च्यून तेल 1 लीटर', ['tel', 'oil', 'fortune', 'तेल', 'फॉर्च्यून'], 'l', 1, 165, 18, 6, 12, 1],
  ['Sugar 1kg', 'चीनी 1 किलो', ['cheeni', 'chini', 'sugar', 'shakkar', 'चीनी', 'शक्कर'], 'kg', 1, 46, 30, 10, 25, 1],
  ['Toor Dal 1kg', 'तूर दाल 1 किलो', ['dal', 'daal', 'toor dal', 'arhar', 'दाल', 'तूर दाल', 'अरहर'], 'kg', 1, 160, 20, 6, 20, 1],
  ['Basmati Rice 1kg', 'बासमती चावल 1 किलो', ['chawal', 'rice', 'basmati', 'चावल', 'बासमती'], 'kg', 1, 110, 25, 8, 25, 1],
  ['Amul Butter 100g', 'अमूल मक्खन 100 ग्राम', ['butter', 'makkhan', 'मक्खन', 'बटर'], 'pc', 1, 58, 12, 4, 24, 1],
  ['Amul Dahi 400g', 'अमूल दही 400 ग्राम', ['dahi', 'curd', 'दही'], 'pc', 1, 35, 10, 4, 24, 1],
  ['Bread', 'ब्रेड', ['bread', 'double roti', 'ब्रेड', 'डबल रोटी'], 'pc', 1, 40, 8, 4, 12, 1],
  ['Amul Paneer 200g', 'अमूल पनीर 200 ग्राम', ['paneer', 'पनीर'], 'pc', 1, 90, 6, 3, 12, 1],
  ['Eggs', 'अंडे', ['anda', 'ande', 'egg', 'eggs', 'अंडा', 'अंडे'], 'pc', 1, 7, 60, 30, 180, 1],
  ['Surf Excel 1kg', 'सर्फ एक्सेल 1 किलो', ['surf', 'surf excel', 'सर्फ'], 'pc', 1, 140, 10, 4, 12, 0],
  ['Vim Bar', 'विम बार', ['vim', 'विम'], 'pc', 1, 10, 24, 8, 48, 0],
  ['Lux Soap', 'लक्स साबुन', ['lux', 'sabun', 'soap', 'साबुन', 'लक्स'], 'pc', 1, 38, 20, 6, 48, 0],
  ['Colgate 100g', 'कोलगेट 100 ग्राम', ['colgate', 'toothpaste', 'कोलगेट'], 'pc', 1, 55, 15, 5, 24, 0],
  ['Clinic Plus Shampoo Sachet', 'क्लिनिक प्लस शैम्पू पाउच', ['shampoo', 'clinic plus', 'शैम्पू'], 'pc', 1, 2, 100, 30, 200, 0],
  ['Tata Tea 250g', 'टाटा चाय 250 ग्राम', ['chai', 'chai patti', 'tea', 'tata tea', 'चाय', 'चायपत्ती'], 'pc', 1, 130, 14, 5, 24, 0],
  ['Bru Coffee Sachet', 'ब्रू कॉफी पाउच', ['coffee', 'bru', 'कॉफी'], 'pc', 1, 5, 40, 12, 96, 0],
  ['Haldiram Bhujia 200g', 'हल्दीराम भुजिया 200 ग्राम', ['bhujia', 'namkeen', 'haldiram', 'भुजिया', 'नमकीन'], 'pc', 1, 55, 16, 5, 24, 0],
  ['Lays Chips', 'लेज़ चिप्स', ['lays', 'chips', 'चिप्स', 'लेज'], 'pc', 1, 20, 30, 10, 48, 0],
  ['Coca-Cola 750ml', 'कोका-कोला 750 मि.ली.', ['coke', 'coca cola', 'cold drink', 'कोक', 'कोल्ड ड्रिंक'], 'pc', 1, 40, 24, 8, 24, 0],
  ['Kissan Jam 200g', 'किसान जैम 200 ग्राम', ['jam', 'kissan', 'जैम'], 'pc', 1, 75, 8, 3, 12, 0],
  ['Poha 500g', 'पोहा 500 ग्राम', ['poha', 'पोहा'], 'pc', 1, 35, 15, 5, 24, 1],
  ['Besan 500g', 'बेसन 500 ग्राम', ['besan', 'बेसन'], 'pc', 1, 60, 12, 4, 24, 1],
  ['Haldi 100g', 'हल्दी 100 ग्राम', ['haldi', 'turmeric', 'हल्दी'], 'pc', 1, 30, 20, 6, 24, 1],
  ['Agarbatti', 'अगरबत्ती', ['agarbatti', 'incense', 'अगरबत्ती'], 'pc', 1, 25, 25, 8, 48, 0],
];

// Customer: [name, name_hi, aliases, phone, balance]
export const SEED_CUSTOMERS = [
  ['Sharma ji', 'शर्मा जी', ['sharma', 'शर्मा'], '9876500001', 450],
  ['Gupta ji (Ramesh)', 'गुप्ता जी (रमेश)', ['gupta', 'ramesh', 'गुप्ता', 'रमेश'], '9876500002', 620],
  ['Gupta ji (Suresh)', 'गुप्ता जी (सुरेश)', ['gupta', 'suresh', 'गुप्ता', 'सुरेश'], '9876500003', 120],
  ['Verma ji', 'वर्मा जी', ['verma', 'वर्मा'], '9876500004', 880],
  ['Khan sahab', 'खान साहब', ['khan', 'खान'], '9876500005', 300],
  ['Patel bhai', 'पटेल भाई', ['patel', 'पटेल'], '9876500006', 0],
  ['Meena didi', 'मीना दीदी', ['meena', 'मीना'], '9876500007', 540],
  ['Singh ji', 'सिंह जी', ['singh', 'सिंह'], '9876500008', 75],
  ['Reddy garu', 'रेड्डी गारू', ['reddy', 'रेड्डी'], '9876500009', 1200],
  ['Joshi ji', 'जोशी जी', ['joshi', 'जोशी'], '9876500010', 0],
];

export const SEED_DISTRIBUTORS = [
  ['Shree Ganesh Traders', '9800000001'], // FMCG: biscuits, noodles, soaps
  ['Annapurna Distributors', '9800000002'], // staples & dairy
];

// Batches with near expiry so "Kya expire hone wala hai?" has an answer. [productName, daysFromNow, qty]
export const SEED_EXPIRING = [
  ['Amul Doodh 500ml', 1, 10],
  ['Bread', 2, 8],
  ['Amul Dahi 400g', 3, 10],
  ['Amul Paneer 200g', 5, 6],
];

export function isoDateFromNow(days) {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}
