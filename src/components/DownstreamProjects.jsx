// The projects that build on Physlib, listed group by group on the Project Priorities
// page. `groups` is src/data/Downstream.json: [{ title, items: [{ org, name, url,
// summary, uses?, links? }] }]. Styled by styles/pages/sponsor.css.
const external = { target: "_blank", rel: "noopener noreferrer" };

export default function DownstreamProjects({ groups }) {
  return (
    <div className="downstream">
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.items.map((item) => (
              <li key={item.url}>
                {/* On the left, what it is called and whose it is; on the right, what it does. */}
                <div>
                  <p className="downstream-name"><a href={item.url} {...external}>{item.name}</a></p>
                  <p className="downstream-org">{item.org}</p>
                </div>
                <div>
                  <p className="downstream-summary">{item.summary}</p>
                  {item.uses?.length > 0 && (
                    <p className="downstream-uses">Uses {item.uses.join(", ")}</p>
                  )}
                  {item.links?.length > 0 && (
                    <p className="downstream-links">
                      {item.links.map((link) => <a key={link.url} href={link.url} {...external}>{link.label}</a>)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
