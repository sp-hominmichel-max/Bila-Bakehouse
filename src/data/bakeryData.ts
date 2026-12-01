import heroSourdoughCounterImg from '../assets/images/hero_sourdough_counter_1794708892687.jpg';
import craftHearthOvenImg from '../assets/images/craft_hearth_oven_1794708893670.jpg';
import productOliveFocacciaImg from '../assets/images/product_olive_focaccia_1794708895017.jpg';
import productCountrySourdoughImg from '../assets/images/product_country_sourdough_1794708892730.jpg';
import productButterCroissantImg from '../assets/images/product_butter_croissant_1794708894237.jpg';
import productBagelImg from '../assets/images/product_bagel_1794712323783.jpg';
import productEnglishMuffinImg from '../assets/images/product_english_muffin_1794712323945.jpg';
import productSeededRyeImg from '../assets/images/product_seeded_rye_1794708893662.jpg';
import productBrownBreadImg from '../assets/images/product_brown_bread_1794712323979.jpg';
import productWhiteBreadImg from '../assets/images/product_white_bread_1794712324406.jpg';
import productBurntCheesecakeImg from '../assets/images/product_burnt_cheesecake_1794713814595.jpg';
import productDarkChocolateCakeImg from '../assets/images/product_dark_chocolate_cake_1794713815225.jpg';
import productOndeOndeCakeImg from '../assets/images/product_onde_onde_cake_1794713816151.jpg';
import productAppleStrudelImg from '../assets/images/product_apple_strudel_1794713817597.jpg';
import productPeachStrudelImg from '../assets/images/product_peach_strudel_1794713818625.jpg';
import productMangoStrudelImg from '../assets/images/product_mango_strudel_1794713817524.jpg';
import productCitronTartImg from '../assets/images/product_citron_tart_1794713818334.jpg';
import productYuzuMangoTartImg from '../assets/images/product_yuzu_mango_tart_1794713818342.jpg';
import productUjiMatchaTartImg from '../assets/images/product_uji_matcha_tart_1794713818546.jpg';
import {
  BAKERY_CATEGORIES,
  BAKERY_ITEMS_CATALOG,
  BAKERY_LOCATION,
  BAKE_SCHEDULE,
  PICKUP_WINDOWS,
  SANDWICH_BREADS_CATALOG,
  SANDWICH_PROTEINS,
  SANDWICH_SPREADS,
  SANDWICH_TOPPINGS,
} from './bakeryCatalog';
import type { BakeryItem, SandwichOption } from '../types/bakery';

export {
  BAKERY_CATEGORIES,
  BAKERY_LOCATION,
  BAKE_SCHEDULE,
  PICKUP_WINDOWS,
  SANDWICH_PROTEINS,
  SANDWICH_SPREADS,
  SANDWICH_TOPPINGS,
};

export const HERO_IMAGE = heroSourdoughCounterImg;
export const CRAFT_IMAGE = craftHearthOvenImg;

const ITEM_IMAGE_BY_ID: Record<string, string> = {
  'olive-rosemary-focaccia': productOliveFocacciaImg,
  sourdough: productCountrySourdoughImg,
  'cultured-butter-croissant': productButterCroissantImg,
  bagel: productBagelImg,
  'english-muffin': productEnglishMuffinImg,
  'seeded-nordic-rye': productSeededRyeImg,
  'brown-bread': productBrownBreadImg,
  'white-bread': productWhiteBreadImg,
  'burnt-cheese-cake': productBurntCheesecakeImg,
  'dark-moist-chocolate-cake': productDarkChocolateCakeImg,
  'onde-onde-cake': productOndeOndeCakeImg,
  'apple-strudel': productAppleStrudelImg,
  'peach-strudel': productPeachStrudelImg,
  'mango-strudel': productMangoStrudelImg,
  'citron-tart': productCitronTartImg,
  'yuzu-mango-tart': productYuzuMangoTartImg,
  'uji-matcha-tart': productUjiMatchaTartImg,
};

export const BAKERY_ITEMS: BakeryItem[] = BAKERY_ITEMS_CATALOG.map((item) => ({
  ...item,
  imageUrl: ITEM_IMAGE_BY_ID[item.id] ?? item.imageUrl,
}));

export const SANDWICH_BREADS: SandwichOption[] = SANDWICH_BREADS_CATALOG.map((bread) => ({
  ...bread,
  imageUrl: ITEM_IMAGE_BY_ID[bread.id] ?? bread.imageUrl,
}));
