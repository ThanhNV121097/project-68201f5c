import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { formatPrice } from "../lib/format";
import type { Shop, Zone } from "../lib/shop";
import ContactForm from "../components/ContactForm";
import { digits } from "../components/ContactDock";
import Icon, { type IconName } from "../components/Icon";
import MapEmbed from "../components/MapEmbed";
import SocialIcon from "../components/SocialIcon";
import Weights from "../components/Weights";

/**
 * CALL, MESSAGE OR VISIT. The ways to reach the shop at the left, each on its
 * own mark — phone, Zalo, email, the address, the hours — and the form on the
 * pink panel at the right. Under them the map, and beside it the twelve
 * districts the shop delivers to with what each costs.
 */
export default function Contact() {
  usePageMeta("pages.contact.title", "pages.contact.description");
  const phone = useContent("contact.phone");
  const zalo = useContent("contact.zalo");
  const email = useContent("contact.email");
  const address = useContent("contact.address");
  const hours = useContent("contact.hours");
  const name = useContent("site.name");
  const mapsHref = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${address}`.trim())}` : undefined;
  const zones = useCollection<Zone>("zones", { sort: "fee", pageSize: 50 }).items;
  const shop = useRecord<Shop>("shop", "mayngot").item;
  const tableLabel = useContent("pages.contact.delivery_caption");
  const rows: { icon: IconName | "zalo"; label: string; value: string; href?: string; testid: string }[] = [
    { icon: "phone", label: "pages.contact.phone", value: phone, href: phone ? `tel:${digits(phone)}` : undefined, testid: "contact-phone" },
    { icon: "zalo", label: "pages.contact.zalo", value: zalo, href: zalo ? `https://zalo.me/${digits(zalo)}` : undefined, testid: "contact-zalo" },
    { icon: "mail", label: "pages.contact.email", value: email, href: email ? `mailto:${email}` : undefined, testid: "contact-email" },
    { icon: "address", label: "pages.contact.address", value: address, testid: "contact-address" },
    { icon: "hours", label: "pages.contact.hours", value: hours, testid: "contact-hours" },
  ];
  return (
    <div className="pt-10">
      <section className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          {/* The heading on ganache, as on the tracking page; the ways to reach the shop under it. */}
          <div className="rounded bg-accent p-6 text-accent-ink sm:p-8 lg:p-10">
            <h1 data-testid="contact-heading" className="text-[length:var(--size-h1)] leading-[1.12] text-accent-ink"><Weights k="pages.contact.heading" /></h1>
            <T k="pages.contact.lead" as="p" className="mt-5 max-w-[50ch] text-sm leading-relaxed text-accent-ink/75" />
          </div>
          <ul className="mt-8 border-t border-line">
            {rows.filter((r) => r.value).map((r) => {
              const inner = (
                <>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface text-ink">
                    {r.icon === "zalo" ? <SocialIcon network="zalo" size={18} /> : <Icon name={r.icon} size={18} />}
                  </span>
                  <span className="min-w-0">
                    <T k={r.label} className="block text-xs uppercase tracking-wider text-ink-soft" />
                    <span className="block font-medium text-ink">{r.value}</span>
                  </span>
                  {r.href && <Icon name="arrow-out" size={16} className="ml-auto shrink-0 text-ink-soft" />}
                </>
              );
              return (
                <li key={r.label} className="border-b border-line">
                  {r.href ? (
                    <a href={r.href} data-testid={r.testid} target={r.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer"
                      className="flex items-center gap-4 py-4 hover:bg-surface">{inner}</a>
                  ) : (
                    <div data-testid={r.testid} className="flex items-center gap-4 py-4">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="rounded bg-[var(--accent-soft)] p-6 sm:p-8 lg:col-span-6 lg:p-10">
          <T k="pages.contact.form_heading" as="h2" className="text-2xl font-bold text-ink" />
          <T k="pages.contact.form_line" as="p" className="mt-2 text-sm text-ink" />
          <ContactForm className="mt-6" />
        </div>
      </section>

      <section id="delivery" className="grid gap-10 py-24 lg:grid-cols-12 lg:gap-12">
        {/* The map, with the address and the way to it always on top: where the
            map is slow or cannot load, the slot still says where the shop is. */}
        <div data-testid="contact-map" className="flex flex-col overflow-hidden rounded bg-surface lg:col-span-7">
          <div className="relative h-80 lg:h-auto lg:min-h-[24rem] lg:flex-1">
            <div aria-hidden="true" className="absolute inset-0 grid place-items-center text-ink-soft">
              <Icon name="address" size={40} />
            </div>
            <MapEmbed className="absolute inset-0 h-full rounded-b-none" />
          </div>
          {address && (
            <div className="flex flex-col gap-3 border-t border-line p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
              <span className="flex min-w-0 items-start gap-3">
                <Icon name="address" size={18} className="mt-0.5 text-ink" />
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{name}</span>
                  <span className="block text-sm text-ink-soft">{address}</span>
                </span>
              </span>
              <a href={mapsHref} target="_blank" rel="noreferrer" data-testid="contact-map-open"
                className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink hover:opacity-90 sm:ml-auto sm:self-auto">
                <T k="pages.contact.map_open" />
                <Icon name="arrow-out" size={16} />
              </a>
            </div>
          )}
        </div>
        <div className="lg:col-span-5">
          <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.contact.delivery" /></h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            <T k="pages.contact.delivery_line" />{" "}
            {shop && <span className="font-semibold tabular-nums text-ink">{formatPrice(shop.free_delivery_from)}</span>}
          </p>
          <table className="mt-6 w-full text-sm" aria-label={tableLabel}>
            <tbody>
              {zones.map((z) => (
                <tr key={z.id} data-record={`zones:${z.id}`} className="border-b border-line">
                  <td className="py-2.5 text-ink">{z.name}</td>
                  <td className="py-2.5 text-ink-soft">{z.time}</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-ink">{formatPrice(z.fee)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
