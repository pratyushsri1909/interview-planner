import { Link } from "react-router"

export default function FreeTierNotice() {
    return <Link className="inline" to="/privacy" target="_blank" rel="noreferrer">
        {import.meta.env.PUBLIC_DEMO ? "Privacy & eligibility (18+) ↗" : "Privacy & data ↗"}
    </Link>
}
