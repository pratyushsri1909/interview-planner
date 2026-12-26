export default function FreeTierNotice({ checked, onChange }) {
    if (!import.meta.env.PUBLIC_DEMO) return null
    return <div className="note butter stack">
        <strong>Professional demo · Adults only</strong>
        <span>Use de-identified excerpts only. Remove names, contact details, personal and confidential information. Google may review submissions and use them to improve its services.</span>
        <label style={{display:"flex", alignItems:"flex-start", gap:"0.75rem"}}>
            <input type="checkbox" style={{width:"1.15rem",height:"1.15rem",flexShrink:0}} required
                checked={checked} onChange={event => onChange(event.target.checked)}/>
            <span>I’m 18 or older, using this for professional purposes in an <a className="inline" href="https://ai.google.dev/gemini-api/docs/available-regions" target="_blank" rel="noreferrer">eligible region</a> outside the EEA, UK and Switzerland. My inputs are de-identified and safe to send to Gemini.</span>
        </label>
    </div>
}
