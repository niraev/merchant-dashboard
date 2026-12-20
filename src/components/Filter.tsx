import { useSearchParams } from 'react-router'

/** A row of choices that keeps its value in the URL, so a filtered list can be shared or reloaded. */
export function Filter({ name, label, options }: { name: string; label: string; options: [value: string, text: string][] }) {
  const [params, setParams] = useSearchParams()
  const current = params.get(name) ?? ''
  return (
    <div className="filter" role="group" aria-label={label}>
      {options.map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={current === value}
          onClick={() =>
            setParams((old) => {
              const next = new URLSearchParams(old)
              if (value) next.set(name, value)
              else next.delete(name)
              return next
            })
          }
        >
          {text}
        </button>
      ))}
    </div>
  )
}
