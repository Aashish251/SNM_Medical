import { useWebsiteContent } from "@entities/website-content/api";
// components/Footer.tsx
import React from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { SlLocationPin } from "react-icons/sl";
import { FiPhone } from "react-icons/fi";
import { GoMail } from "react-icons/go";

import { SNM_WEBSITE_LOGO } from "@assets/index";
import { publicNav } from "@shared/config/navlinks";
import {
  SNM_ADMIN_USERTYPE,
  SNM_MS_USERTYPE,
  SNM_NAV_PATIENT_REGISTRATION_LABEL,
  SNM_SITE_LOGO_DESCRIPTION,
  SNM_SITE_LOGO_TITLE,
  SNM_SITE_META_TITLE,
} from "@shared/constants";
import { services, SNMSocialMedia } from "@shared/config/common";
import { useAppSelector } from "@app/store/hooks";

const Footer: React.FC = () => {
  const { contact } = useWebsiteContent();
  const { isSignedIn, userType } = useAppSelector((state) => state.auth);

  const visibleServices = services.filter((s) => {
    if (s.title === SNM_NAV_PATIENT_REGISTRATION_LABEL) {
      return (
        isSignedIn &&
        (userType === SNM_MS_USERTYPE || userType === SNM_ADMIN_USERTYPE)
      );
    }
    return true;
  });

  return (
    <footer className="bg-to-two-right-theme-gradient font-sewa text-white">
      {/* Top wave / decorative separator (optional) */}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.15fr_0.65fr_1.1fr_1.1fr] gap-6 sm:gap-8">
          {/* Brand */}
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <img
                src={SNM_WEBSITE_LOGO}
                alt={SNM_SITE_LOGO_TITLE}
                width={56}
                height={56}
                className="rounded-full border-2 border-white/30 shadow-sm flex-shrink-0"
              />
              <div className="min-w-0">
                <h4 className="font-sewa-display text-xl font-bold leading-tight tracking-tight">
                  {SNM_SITE_LOGO_TITLE}
                </h4>
                <p className="mt-1 text-sm leading-relaxed text-white/90">
                  {SNM_SITE_LOGO_DESCRIPTION}
                </p>
              </div>
            </div>

            {/* social icons */}
            <div className="flex items-center gap-2 mt-2">
              {SNMSocialMedia.map((s) => {
                const Icon = s.icon;
                return (
                  <motion.a
                    key={s.id}
                    href={s.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover={{ scale: 1.06 }}
                    whileFocus={{ scale: 1.03 }}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/25 transition"
                    aria-label={s.title}
                    title={s.title}
                  >
                    <Icon size={16} />
                  </motion.a>
                );
              })}
            </div>

            {/* brief trust / CTA */}
            <p className="mt-3 text-sm leading-relaxed text-white/90">
              Serving the community with health & welfare initiatives. Join our
              mission.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h5 className="mb-3 text-base font-bold">
              Quick Links
            </h5>
            <ul className="space-y-2">
              {publicNav.slice(0, 6).map((link, i) => (
                <li key={i}>
                  <motion.div whileHover={{ x: 6 }} className="inline-block">
                    <Link
                      to={link.href}
                      className="text-sm text-white/90 hover:text-yellow-200 transition"
                    >
                      {link.text}
                    </Link>
                  </motion.div>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div className="space-y-2">
            <h5 className="mb-3 text-base font-bold">
              Our Services
            </h5>
            <ul className="space-y-3">
              {visibleServices.map((s) => (
                <li key={s.title} className="flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-base flex-shrink-0">
                    {s.icon && <s.icon size={24} />}
                  </div>
                  <div>
                    <Link
                      to={s.href}
                      className="text-sm font-semibold block hover:text-yellow-200 transition"
                    >
                      {s.title}
                    </Link>
                    <p className="text-[0.8125rem] leading-relaxed text-white/90">{s.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Newsletter */}
          <div className="space-y-2">
            <h5 className="mb-3 text-base font-bold">
              Contact Us
            </h5>

            <address className="not-italic break-words text-sm space-y-3 text-white/90">
              <div className="flex items-start gap-3">
                <span className="mt-1 text-lg text-white/80">
                  <SlLocationPin />
                </span>
                <span className="min-w-0 text-sm">{contact.address}</span>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-1 text-lg text-white/80">
                  <FiPhone />
                </span>
                <Link
                  to={`tel:${contact.phone}`}
                  className="text-sm hover:text-yellow-200 transition"
                >
                  {contact.phone}
                </Link>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-1 text-lg text-white/80">
                  <GoMail />
                </span>
                <Link
                  to={`mailto:${contact.email}`}
                  className="min-w-0 text-sm hover:text-yellow-200 transition"
                >
                  {contact.email}
                </Link>
              </div>
            </address>
          </div>
        </div>

        {/* bottom bar */}
        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col-reverse sm:flex-row items-center sm:items-center justify-between gap-3">
          <div className="text-sm text-white/80 text-center sm:text-left mt-3 sm:mt-0">
            © {new Date().getFullYear()} {SNM_SITE_LOGO_TITLE}. All rights
            reserved.
            <span className="block text-[0.8125rem] text-white/85 mt-1">
              {SNM_SITE_META_TITLE} Initiative
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to=""
              className="text-sm text-white/70 hover:text-white transition"
            >
              Privacy Policy
            </Link>
            <Link
              to=""
              className="text-sm text-white/70 hover:text-white transition"
            >
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
