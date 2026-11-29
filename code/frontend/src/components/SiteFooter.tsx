import { Link } from "react-router-dom";
import { T, useContent } from "../editable";
import { useCollection } from "../data";
import type { Kind } from "../lib/shop";
import { digits } from "./ContactDock";
import Icon from "./Icon";
import Logo from "./Logo";
import PhotoCredits from "./PhotoCredits";
import SocialIcon from "./SocialIcon";

/**
 * THE FOOTER: white, under a hairline that stops at the measure like the
 * header's — the mark and one line at the left, then the kinds of cake, the
 * help pages, and the shop's own address, hours, phone and email, each on
 * its icon. The stock photographs' credits sit at its foot, small.
 */
export default function SiteFooter() {
  const kinds = useCollection<Kind>("categories", { pageSize: 12 }).items;
  const phone = useContent("contact.phone");
  const zalo = useContent("contact.zalo");
  const email = useContent("contact.email");
  const address = useContent("contact.address");
  const hours = useContent("contact.hours");
  const zaloLabel = useContent("contact.dock.zalo");
  return (
    <footer className="mx-auto mt-24 max-w-page px-[var(--gutter)] pb-10 text-ink">
      <div className="grid gap-10 border-t border-line pt-12 text-sm sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4">
          <Logo />
          <T k="footer.line" as="p" className="mt-4 max-w-[38ch] leading-relaxed text-ink-soft" />
          {zalo && (
            <a href={`https://zalo.me/${digits(zalo)}`} target="_blank" rel="noreferrer" aria-label={zaloLabel}
              className="mt-5 grid h-10 w-10 place-items-center rounded-full border border-line text-ink hover:bg-accent hover:text-accent-ink">
              <SocialIcon network="zalo" size={18} />
            </a>
          )}
        </div>
        {kinds.length > 0 && (
          <nav aria-label="Cakes" className="lg:col-span-2">
            <T k="footer.cakes" as="p" className="mb-3 font-semibold" />
            <ul className="flex flex-col gap-2">
              {kinds.map((k) => (
                <li key={k.id}><Link to={`/cakes?category=${k.id}`} className="text-ink-soft hover:text-ink">{k.name}</Link></li>
              ))}
            </ul>
          </nav>
        )}
        <nav aria-label="Help" className="lg:col-span-2">
          <T k="footer.help" as="p" className="mb-3 font-semibold" />
          <ul className="flex flex-col gap-2">
            <li><Link to="/track" className="text-ink-soft hover:text-ink"><T k="footer.track" /></Link></li>
            <li><Link to="/about" className="text-ink-soft hover:text-ink"><T k="footer.about" /></Link></li>
            <li><Link to="/contact" className="text-ink-soft hover:text-ink"><T k="footer.contact" /></Link></li>
            <li><Link to="/admin" className="text-ink-soft hover:text-ink"><T k="footer.admin" /></Link></li>
          </ul>
        </nav>
        <div className="lg:col-span-4">
          <T k="footer.visit" as="p" className="mb-3 font-semibold" />
          <ul className="flex flex-col gap-2.5 text-ink-soft">
            {address && <li className="flex items-start gap-2.5"><Icon name="address" size={17} className="mt-0.5 text-ink" />{address}</li>}
            {hours && <li className="flex items-start gap-2.5"><Icon name="hours" size={17} className="mt-0.5 text-ink" />{hours}</li>}
            {phone && <li className="flex items-start gap-2.5"><Icon name="phone" size={17} className="mt-0.5 text-ink" /><a href={`tel:${digits(phone)}`} className="hover:text-ink">{phone}</a></li>}
            {email && <li className="flex items-start gap-2.5"><Icon name="mail" size={17} className="mt-0.5 text-ink" /><a href={`mailto:${email}`} className="hover:text-ink">{email}</a></li>}
          </ul>
        </div>
      </div>
      <PhotoCredits className="mt-10 text-xs text-ink-soft" />
    </footer>
  );
}
