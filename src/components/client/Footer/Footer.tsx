'use client';

import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import { FaWhatsapp, FaFacebook, FaInstagram } from 'react-icons/fa';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const router = useRouter();
  const pathname = usePathname();

  const handleNavigation = (e: React.MouseEvent, href: string) => {
    e.preventDefault();

    if (href.startsWith('http')) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }

    if (href.includes('#')) {
      const hashIndex = href.indexOf('#');
      const targetPath = href.slice(0, hashIndex) || '/';
      const elementId = href.slice(hashIndex + 1);

      if (pathname === targetPath) {
        const element = document.getElementById(elementId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
          window.history.pushState(null, '', href);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
          return;
        }
      }
      router.push(href);
      return;
    }

    if (href === '/') {
      if (pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        window.history.pushState(null, '', '/');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      } else {
        router.push('/');
      }
      return;
    }

    router.push(href);
  };

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Shop', href: '/#shop' },
    { name: 'Contact', href: '/#contact' },
    { name: 'Reviews', href: '/#reviews' },
  ];

  const socialLinks = [
    {
      name: 'Facebook',
      icon: <FaFacebook />,
      href: 'https://www.facebook.com/share/1GNUrajXe9/',
      bg: 'bg-blue-700',
    },
    {
      name: 'Instagram',
      icon: <FaInstagram />,
      href: 'https://www.instagram.com/fleur_marwa_?avpt=a2s3N3hwMjM3cXpm',
      bg: 'bg-pink-600',
    },
    {
      name: 'WhatsApp',
      icon: <FaWhatsapp />,
      href: 'https://wa.me/+212662050271',
      bg: 'bg-green-600',
    },
  ];

  return (
    <footer className="bg-white/60 backdrop-blur-sm shadow-md border-t border-slate-100/50 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {/* Brand Column */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={(e) => handleNavigation(e, '/')}
              className="flex items-center gap-2.5 cursor-pointer group w-fit bg-transparent border-none p-0 text-left"
            >
              <div className="relative w-10 h-10 rounded-full overflow-hidden bg-white/20 shadow-sm ring-1 ring-amber-100/30">
                <Image
                  src="/photos/image.png"
                  alt="Fleur Marwa"
                  fill
                  sizes="40px"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <span className="text-lg font-serif italic font-bold bg-gradient-to-r from-amber-700 to-amber-500 bg-clip-text text-transparent drop-shadow-sm whitespace-nowrap">
                Fleur Marwa
              </span>
            </button>

            <p className="text-slate-600 text-sm leading-relaxed">
              Premium quality products with elegance and style. Your trusted destination for exceptional artisanal shopping.
            </p>

            <div className="flex gap-3 pt-2">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.name}
                  className={`w-10 h-10 rounded-full ${social.bg} flex items-center justify-center text-white hover:scale-110 transition duration-300 shadow-md`}
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-display font-bold text-slate-800 uppercase tracking-wider border-l-2 border-amber-500 pl-3">
              Quick Links
            </h3>
            <ul className="mt-5 space-y-3">
              {navLinks.map((link) => (
                <li key={link.name}>
                  <button
                    type="button"
                    onClick={(e) => handleNavigation(e, link.href)}
                    className="text-slate-600 hover:text-amber-600 transition-colors duration-200 text-sm font-medium cursor-pointer bg-transparent border-none p-0 flex items-center gap-1.5 group"
                  >
                    <span className="w-0 h-0.5 bg-amber-500 transition-all duration-300 group-hover:w-3 rounded-full" />
                    {link.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-sm font-display font-bold text-slate-800 uppercase tracking-wider border-l-2 border-amber-500 pl-3">
              Contact Info
            </h3>
            <ul className="mt-5 space-y-3">
              <li className="flex items-start gap-2.5 text-slate-600 text-sm leading-relaxed">
                <span>
                  à côté de Salon AL AMIRATE, Av Mohamed Bahnini,
                  <br />
                  Essaouira 44000, Morocco
                </span>
              </li>

              <li>
                <a
                  href="mailto:fleurmarwa038@gmail.com"
                  className="flex items-center gap-2.5 text-slate-600 hover:text-amber-600 text-sm transition-colors"
                >
                  <span>fleurmarwa038@gmail.com</span>
                </a>
              </li>
              <li>
                <a
                  href="tel:+212662050271"
                  className="flex items-center gap-2.5 text-slate-600 hover:text-amber-600 text-sm transition-colors"
                >
                  <span>Abdelkader : +212 6 62 05 02 71</span>
                </a>
              </li>
              <li>
                <a
                  href="tel:+212632485332"
                  className="flex items-center gap-2.5 text-slate-600 hover:text-amber-600 text-sm transition-colors"
                >
                  <span>Rachid : +212 6 32 48 53 32</span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-slate-200/60 py-6 bg-slate-50/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-500 text-sm">
            &copy; {currentYear} Fleur Marwa. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}