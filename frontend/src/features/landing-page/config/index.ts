import {
  HOME_HERO_BANNER_IMAGE1,
  HOME_HERO_BANNER_IMAGE2,
  HOME_HERO_BANNER_IMAGE3,
  HOME_HERO_BANNER_IMAGE4,
  HOME_HERO_ABOUT_IMAGE1,
  HOME_HERO_ABOUT_IMAGE2,
  HOME_HERO_ABOUT_IMAGE3,
  HOME_HERO_ABOUT_IMAGE4,
  HOME_HERO_ABOUT_IMAGE5,
  HOME_HERO_BANNER_IMAGE5,
  HOME_HERO_BANNER_IMAGE6,
  HOME_HERO_BANNER_IMAGE7,
  HOME_HERO_BANNER_IMAGE8,
  HOME_HERO_BANNER_IMAGE9,
  HOME_HERO_BANNER_IMAGE10,
} from "@assets/index";

export const heroPhotos = [
  { src: HOME_HERO_BANNER_IMAGE1, alt: "A volunteer doctor speaking with a patient at a community health camp" },
  { src: HOME_HERO_BANNER_IMAGE2, alt: "A nurse assisting a smiling donor at a blood donation camp" },
  { src: HOME_HERO_BANNER_IMAGE3, alt: "An older man trying on glasses with an optometrist" },
  { src: HOME_HERO_BANNER_IMAGE4, alt: "A pharmacist handing a patient her medicine at the camp dispensary" },
];

// Keep the original CMS indexes so editors can identify and replace old posters.
export const images = [
  ...heroPhotos.map((photo) => photo.src),
  HOME_HERO_BANNER_IMAGE5,
  HOME_HERO_BANNER_IMAGE6,
  HOME_HERO_BANNER_IMAGE7,
  HOME_HERO_BANNER_IMAGE8,
  HOME_HERO_BANNER_IMAGE9,
  HOME_HERO_BANNER_IMAGE10,
];

export const aboutImages = [
  {
    image: HOME_HERO_ABOUT_IMAGE1,
    title: "Blood Bank Ceremony Highlights",
    content: `The gathering reflects strong community participation, collective support, and the dignified presence of respected spiritual and social leaders, highlighting the significance of the occasion.`,
  },
  {
    image: HOME_HERO_ABOUT_IMAGE2,
    title: "Blood Donation Camp",
    content: `A blood donation camp was organized across multiple cities and regions with the aim of serving humanity.

Along with volunteers, devotees came forward to donate blood selflessly, reflecting a deep sense of compassion and social responsibility.

The donation process was carried out under proper medical supervision, with blood bags safely collected and medical supplies arranged in an organized manner.

A dedicated team of volunteers remained present throughout, ensuring smooth coordination and support.

“Sometimes, a simple act of humanity can make the biggest difference.”`,
  },
  {
    image: HOME_HERO_ABOUT_IMAGE3,
    title: "Dispensary Facility Setup",
    content: `A large dispensary has been set up and this facility is dedicated to serving people arriving from different countries, states, and cities, providing them with essential medical care and support during the event.

• Multiple hospital beds are neatly arranged in rows, each equipped with clean white sheets and pillows, and many beds are accompanied by IV stands.
• The environment is clean, well-organized, and brightly lit, with a tent-like ceiling structure that reflects a thoughtfully planned temporary medical setup.`,
  },
  {
    image: HOME_HERO_ABOUT_IMAGE4,
    title: "Medical Camp Overview",
    content: `A Medical Camp is a planned healthcare outreach initiative aimed at providing basic to specialized medical services to a defined population, particularly in underserved or remote areas. The primary objective is to improve community health awareness, enable early detection of diseases, and offer immediate medical consultation and treatment where access to healthcare facilities is limited.`,
  },
  {
    image: HOME_HERO_ABOUT_IMAGE5,
    title: "Free Health Care Camp",
    content: `A Free Health Care Camp is a community-focused initiative organized to provide basic medical services at no cost, particularly for individuals who may have limited access to healthcare facilities. These camps are typically conducted by hospitals, NGOs, charitable trusts, government bodies, or corporate social responsibility (CSR) programs.`,
  },
];



