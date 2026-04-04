// client/src/auth/badges.js

import startBadge from "../assets/Images/Badges/Stocked-Badge-Start.png";
import bronzeBadge from "../assets/Images/Badges/Stocked-Badge-Bronze.png";
import silverBadge from "../assets/Images/Badges/Stocked-Badge-Silver.png";
import goldBadge from "../assets/Images/Badges/Stocked-Badge-Gold.png";
import platBadge from "../assets/Images/Badges/Stocked-Badge-Plat.png";
import diamondBadge from "../assets/Images/Badges/Stocked-Badge-Diamond.png";
import rubyBadge from "../assets/Images/Badges/Stocked-Badge-Ruby.png";

export const BADGES = [
  { 
    key: "start", 
    label: "Start", 
    img: startBadge, 
    color: "#22c55e",
    description: "Complete 1 official course."
  },
  { 
    key: "bronze", 
    label: "Bronze", 
    img: bronzeBadge, 
    color: "#cd7f32",
    description: "Complete 2 official courses."
  },
  { 
    key: "silver", 
    label: "Silver", 
    img: silverBadge, 
    color: "#c0c0c0",
    description: "Complete 3 official courses."
  },
  { 
    key: "gold", 
    label: "Gold", 
    img: goldBadge, 
    color: "#ffd700",
    description: "Complete 4 official courses."
  },
  { 
    key: "plat", 
    label: "Platinum", 
    img: platBadge, 
    color: "#e5e4e2",
    description: "Complete 5 official courses."
  },
  { 
    key: "diamond", 
    label: "Diamond", 
    img: diamondBadge, 
    color: "#b9f2ff",
    description: "Complete 6 official courses."
  },
  { 
    key: "ruby", 
    label: "Ruby", 
    img: rubyBadge, 
    color: "#ff1744",
    description: "Complete 7 official courses."
  },
];