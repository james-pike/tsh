import { createContextId } from "@builder.io/qwik";
import type { Signal } from "@builder.io/qwik";

export type Locale = "en" | "fr";

export const LocaleContext = createContextId<Signal<Locale>>("locale");

const translations = {
  // Footer / privacy
  "footer.privacypolicy": { en: "Privacy Policy", fr: "Politique de confidentialité" },
  "privacy.title": { en: "Privacy Policy", fr: "Politique de confidentialité" },
  "privacy.body": { en: "Customer names are stored in our database with order details. Email addresses and phone numbers are not stored in our database; this information appears only in order confirmation emails, which are processed by a third-party email provider (Resend) and retained for up to 30 days before deletion. To learn more, please contact info@safetyhouse.ca.", fr: "Le nom du client est conservé dans notre base de données, avec le détail de la commande. Les adresses courriel et les numéros de téléphone ne sont pas conservés dans notre base de données; ces renseignements figurent uniquement dans les courriels de confirmation de commande, traités par un fournisseur de courriel tiers (Resend) et conservés pendant un maximum de 30 jours avant leur suppression. Pour en savoir plus, veuillez communiquer avec info@safetyhouse.ca." },
  // Header nav
  "nav.home": { en: "Home", fr: "Accueil" },
  "nav.back": { en: "Back", fr: "Retour" },
  "nav.apparel": { en: "Shop", fr: "Boutique" },
  "nav.milestone": { en: "Shop", fr: "Boutique" },
  "search.placeholder": { en: "Search", fr: "Rechercher" },

  // Apparel catalog
  "apparel.all": { en: "All", fr: "Tous" },

  // Product badges
  "badge.bestseller": { en: "Best Seller", fr: "Meilleur vendeur" },
  "badge.new": { en: "New", fr: "Nouveau" },
  "badge.staffpick": { en: "Staff Pick", fr: "Choix du personnel" },
  "badge.popular": { en: "Popular", fr: "Populaire" },
  "badge.required": { en: "Required", fr: "Obligatoire" },

  // Product card
  "product.specsheet.pdf": { en: "View Spec Sheet (PDF)", fr: "Voir la fiche technique (PDF)" },

  // Product modal
  "modal.material": { en: "Material", fr: "Matière" },
  "modal.size": { en: "Size", fr: "Taille" },
  "modal.color": { en: "Color", fr: "Couleur" },
  "modal.quantity": { en: "Quantity", fr: "Quantité" },
  "modal.addtocart": { en: "Add to Cart", fr: "Ajouter" },
  "modal.added": { en: "Added!", fr: "Ajouté!" },
  "modal.selectsize": { en: "Select a Size", fr: "Choisir une taille" },
  "modal.onesize": { en: "One Size", fr: "Taille unique" },

  // Cart drawer
  "cart.mycart": { en: "My Cart", fr: "Panier" },
  "cart.short": { en: "Cart", fr: "Panier" },
  "cart.title": { en: "MY CART", fr: "PANIER" },
  "cart.empty": { en: "Your cart is empty", fr: "Votre panier est vide" },
  "cart.backtoapparel": { en: "Back to shop", fr: "Retour à la boutique" },
  "cart.item": { en: "item", fr: "article" },
  "cart.items": { en: "items", fr: "articles" },
  "cart.invoice.total": { en: "Total", fr: "Total" },
  "cart.invoice.subtotal": { en: "Subtotal", fr: "Sous-total" },
  "cart.invoice.tax": { en: "Tax", fr: "Taxe" },
  "cart.orderdetails": { en: "Order Details", fr: "Détails de la commande" },
  "cart.firstname": { en: "First Name *", fr: "Prénom *" },
  "cart.lastname": { en: "Last Name *", fr: "Nom *" },
  "cart.phone": { en: "Phone Number *", fr: "Téléphone *" },
  "cart.email": { en: "Email *", fr: "Courriel *" },
  "cart.province": { en: "Province *", fr: "Province *" },
  "cart.address": { en: "Street Address *", fr: "Adresse *" },
  "cart.city": { en: "City *", fr: "Ville *" },
  "cart.postal": { en: "Postal Code *", fr: "Code postal *" },
  "cart.createorder": { en: "Place Order", fr: "Commander" },
  "cart.placing": { en: "Placing order…", fr: "Traitement…" },
  "cart.continuepayment": { en: "Continue to Payment", fr: "Passer au paiement" },
  // Payment method
  "pay.title": { en: "Payment", fr: "Paiement" },
  "pay.card": { en: "Credit card", fr: "Carte de crédit" },
  "pay.giftcard": { en: "Gift card", fr: "Carte-cadeau" },
  "pay.giftcard_card": { en: "Gift card + credit card", fr: "Carte-cadeau + carte de crédit" },
  "pay.gift.label": { en: "Gift card (optional)", fr: "Carte-cadeau (facultatif)" },
  "pay.gift.placeholder": { en: "Gift card number", fr: "Numéro de carte-cadeau" },
  "pay.gift.apply": { en: "Apply", fr: "Appliquer" },
  "pay.gift.checking": { en: "Checking…", fr: "Vérification…" },
  "pay.gift.enter": { en: "Enter a gift card code.", fr: "Entrez un code de carte-cadeau." },
  "pay.gift.invalid": { en: "Gift card not found or inactive.", fr: "Carte-cadeau introuvable ou inactive." },
  "pay.gift.balance": { en: "Gift card balance", fr: "Solde de la carte-cadeau" },
  "pay.gift.applied": { en: "Applied to this order", fr: "Appliqué à cette commande" },
  "pay.gift.balance.due": { en: "Balance due (card)", fr: "Solde dû (carte)" },
  "pay.gift.card.remaining": { en: "Remaining on card", fr: "Solde restant sur la carte" },
  "pay.gift.short": { en: "This gift card doesn't cover the full order — choose \"Gift card + credit card\" to pay the balance.", fr: "Cette carte-cadeau ne couvre pas la totalité — choisissez « Carte-cadeau + carte de crédit » pour payer le solde." },
  "cart.ordersummary": { en: "Order Summary", fr: "Résumé de la commande" },

  // Cart errors
  "cart.error.network": { en: "Network error placing order", fr: "Erreur réseau lors de la commande" },
  "cart.error.unconfirmed": { en: "We couldn't confirm your order was received. Your cart has been kept — please try again.", fr: "Nous n'avons pas pu confirmer la réception de votre commande. Votre panier a été conservé — veuillez réessayer." },
  "order.fail.title": { en: "Order Not Submitted", fr: "Commande non soumise" },
  "order.fail.text": {
    en: "Your order could not be submitted at this time. Please try again.",
    fr: "Votre commande n'a pas pu être soumise pour le moment. Veuillez réessayer.",
  },
  "order.fail.retry": { en: "Try Again", fr: "Réessayer" },
  "filter.fit": { en: "Fit", fr: "Coupe" },
  "filter.brand": { en: "Brand", fr: "Marque" },
  "filter.clear": { en: "Clear filters", fr: "Effacer les filtres" },
  "fit.men": { en: "Men", fr: "Hommes" },
  "fit.women": { en: "Women", fr: "Femmes" },
  "fit.unisex": { en: "Unisex", fr: "Unisexe" },
  "gender.mens": { en: "Men's", fr: "Homme" },
  "gender.womens": { en: "Women's", fr: "Femme" },
  "variant.Regular": { en: "Regular", fr: "Régulier" },
  "variant.Tall": { en: "Tall", fr: "Grand" },
  "variant.Short": { en: "Short", fr: "Court" },
  "prov.AB": { en: "Alberta", fr: "Alberta" },
  "prov.BC": { en: "British Columbia", fr: "Colombie-Britannique" },
  "prov.MB": { en: "Manitoba", fr: "Manitoba" },
  "prov.NB": { en: "New Brunswick", fr: "Nouveau-Brunswick" },
  "prov.NL": { en: "Newfoundland and Labrador", fr: "Terre-Neuve-et-Labrador" },
  "prov.NS": { en: "Nova Scotia", fr: "Nouvelle-Écosse" },
  "prov.ON": { en: "Ontario", fr: "Ontario" },
  "prov.PE": { en: "Prince Edward Island", fr: "Île-du-Prince-Édouard" },
  "prov.QC": { en: "Quebec", fr: "Québec" },
  "prov.SK": { en: "Saskatchewan", fr: "Saskatchewan" },

  // Order confirmation
  "order.title": { en: "Thank you for your order!", fr: "Merci pour votre commande!" },
  "order.text": {
    en: "Your order has been sent for processing and you will receive an order confirmation email.",
    fr: "Votre commande a été envoyée pour traitement et vous recevrez un courriel de confirmation de commande.",
  },
  // Electrical login's wording ("a confirmation email", no second "order").
  "order.continue": { en: "Home", fr: "Accueil" },

  // Categories (used in apparel chips & product cards)
  "cat.Workwear": { en: "Workwear", fr: "Vêtements de travail" },
  "cat.Hi-Vis & FR": { en: "Hi-Vis & FR", fr: "Haute visibilité et ignifuge" },
  "cat.Casual": { en: "Casual", fr: "Tout-aller" },
  "cat.Safety Supplies": { en: "Safety Supplies", fr: "Fournitures de sécurité" },
  "cat.Hi-Vis": { en: "Hi-Vis", fr: "Haute visibilité" },
  "cat.FR Clothing": { en: "FR Clothing", fr: "Vêtements ignifuges" },
  "cat.Coveralls": { en: "Coveralls", fr: "Combinaisons" },
  "cat.Rainwear": { en: "Rainwear", fr: "Vêtements de pluie" },
  "cat.Gloves": { en: "Gloves", fr: "Gants" },
  "cat.Polos": { en: "Polos", fr: "Polos" },
  "cat.T-Shirts": { en: "T-Shirts", fr: "T-Shirts" },
  "cat.Hoodies": { en: "Hoodies", fr: "Kangourous" },
  "cat.Hats": { en: "Headwear", fr: "Couvre-chefs" },
  "cat.CapsBeanies": { en: "Headwear", fr: "Couvre-chefs" },
  "cat.Safety": { en: "Safety", fr: "Sécurité" },
  "cat.Caps": { en: "Headwear", fr: "Couvre-chefs" },
  "cat.Jackets": { en: "Jackets", fr: "Manteaux" },
  "cat.JacketsHoodies": { en: "Jackets & Hoodies", fr: "Manteaux et capuchons" },
  "cat.Work Wear": { en: "Workwear", fr: "Travail" },
  "cat.Flame Resistant": { en: "Flame Resistant", fr: "Vêtements ignifuges" },
  "cat.Shirts": { en: "Shirts", fr: "Chemises" },
  "cat.Sweaters": { en: "Sweaters", fr: "Chandails" },
  "cat.Fleece": { en: "Fleece", fr: "Molletons" },
  "cat.Bags": { en: "Bags", fr: "Sacs" },
  "cat.Footwear": { en: "Footwear", fr: "Chaussures" },
  "cat.Headwear": { en: "Headwear", fr: "Couvre-chefs" },
  "cat.Pants": { en: "Pants", fr: "Pantalons" },
  "cat.Safety Vests": { en: "Safety Vests", fr: "Gilets de sécurité" },
  "cat.Safety Shirts": { en: "Safety Shirts", fr: "Chemises de sécurité" },
  "cat.Safety Hoodies": { en: "Safety Hoodies", fr: "Kangourous de sécurité" },
  "cat.Safety Jackets": { en: "Safety Jackets", fr: "Manteaux de sécurité" },
  "cat.Safety Shoes": { en: "Safety Shoes", fr: "Chaussures de sécurité" },
  "cat.Safety Boots": { en: "Safety Boots", fr: "Bottes de sécurité" },
  "cat.SWAG": { en: "SWAG", fr: "SWAG" },
  "cat.Accessories": { en: "Accessories", fr: "Accessoires" },
  "cat.New Hire Kit": { en: "Office Welcome Kit", fr: "Trousse bureau" },
  "cat.newhirekit.short": { en: "Office Kit", fr: "Trousse bureau" },

  // Product detail
  "product.more": { en: "More", fr: "Plus de" },
  "product.notfound": { en: "Product not found.", fr: "Produit introuvable." },
  "product.waist": { en: "Waist", fr: "Tour de taille" },
  "product.length": { en: "Length", fr: "Longueur" },
  "product.variant": { en: "Variant", fr: "Variante" },
  "product.select": { en: "Select", fr: "Choisir" },
} as const;

export type TranslationKey = keyof typeof translations;

export function t(key: TranslationKey, locale: Locale): string {
  return translations[key]?.[locale] ?? translations[key]?.en ?? key;
}
