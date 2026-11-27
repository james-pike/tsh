import { component$, useContext } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { InfoPage, STORE, HOURS } from "../../components/info-page/info-page";

export default component$(() => {
  const locale = useContext(LocaleContext);
  const fr = locale.value === "fr";
  return (
    <InfoPage
      title={fr ? "Nous joindre" : "Contact us"}
      lede={fr ? "Passez au magasin, appelez-nous ou écrivez-nous." : "Visit the store, call, or send us an email."}
    >
      <div class="sh-contact">
        <section class="sh-contact__card">
          <h2>{fr ? "Le magasin" : "The store"}</h2>
          <address>
            {STORE.street}<br />
            {STORE.city}
          </address>
          <a class="sh-link" href={STORE.map} target="_blank" rel="noopener noreferrer">{fr ? "Itinéraire" : "Get directions"}</a>
          <dl class="sh-contact__list">
            <div><dt>{fr ? "Téléphone et télécopieur" : "Phone & fax"}</dt><dd><a href={STORE.tel}>{STORE.phone}</a></dd></div>
            <div><dt>{fr ? "Courriel" : "Email"}</dt><dd><a href={`mailto:${STORE.email}`}>{STORE.email}</a></dd></div>
          </dl>
        </section>
        <section class="sh-contact__card">
          <h2>{fr ? "Heures d’ouverture" : "Store hours"}</h2>
          <table class="sh-hours">
            <tbody>
              {HOURS.map((d) => (
                <tr key={d.en}>
                  <th scope="row">{fr ? d.fr : d.en}</th>
                  <td>{fr ? d.hours.fr : d.hours.en}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="sh-note">
            {fr
              ? "Fermé les longues fins de semaine. Les dimanches de décembre : 10 h – 16 h."
              : "Closed on long weekends. December Sundays: 10:00 AM – 4:00 PM."}
          </p>
        </section>
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "Contact — The Safety House",
  meta: [{ name: "description", content: "The Safety House, 595 West Hunt Club Road, Nepean, ON. Phone 613-224-6804. Email info@safetyhouse.ca. Store hours." }],
};
