import { getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf } from "../services/interview.api"
import { createContext, useContext, useEffect, useState } from "react"
import { useParams } from "react-router"

export const InterviewContext = createContext()

export const useInterview = ({ history = true } = {}) => {
    const { interviewId } = useParams()
    const { report, setReport, reports, setReports } = useContext(InterviewContext)
    const [loaded, setLoaded] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")

    const key = interviewId ? "report/" + interviewId : "history"

    useEffect(() => {
        if (!history && !interviewId) return
        let current = true
        const request = interviewId ? getInterviewReportById(interviewId) : getAllInterviewReports()
        request.then(data => {
            if (!current) return
            if (interviewId) setReport(data.interviewReport)
            else setReports(data.interviewReports)
            setLoaded({ key, latestStats: data.latestStats })
        }).catch(err => {
            if (current) setLoaded({ key, error: err.message })
        })
        return () => { current = false }
    }, [history, interviewId, key, setReport, setReports])

    const generateReport = async fields => {
        setBusy(true)
        setError("")
        try {
            const data = await generateInterviewReport(fields)
            return data.interviewReport
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }


    const getResumePdf = async (standardOnly = false) => {
        setBusy(true)
        setError("")
        try {
            const result = await generateResumePdf({ interviewReportId: interviewId, standardOnly })
            if (result.pdf.type !== "application/pdf" || !result.pdf.size) throw new Error("The server did not return a PDF.")
            return result
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    return {
        loading: loaded?.key !== key, loadError: loaded?.key === key && loaded.error,
        report, reports, latestStats: loaded?.latestStats, busy, error, setError, generateReport, getResumePdf
    }
}
