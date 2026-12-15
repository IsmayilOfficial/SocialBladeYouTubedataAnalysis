from __future__ import annotations

from io import BytesIO
import pandas as pd
import plotly.express as px
import streamlit as st

st.set_page_config(page_title="CreatorIQ · YouTube Analytics", page_icon="▶", layout="wide", initial_sidebar_state="expanded")

THEMES = {
    "Dark": {"bg":"#0b1020","sidebar":"#0b1220","panel":"#111a2b","ink":"#e9eefb","muted":"#91a0b9","line":"rgba(148,163,184,.18)","metric":"#19243b"},
    "Light": {"bg":"#f4f6fb","sidebar":"#ffffff","panel":"#ffffff","ink":"#172033","muted":"#667085","line":"rgba(31,41,55,.13)","metric":"#ffffff"},
}
theme_name = st.sidebar.selectbox("Appearance", list(THEMES), index=0)
theme = THEMES[theme_name]
plotly_template = "plotly_dark" if theme_name == "Dark" else "plotly_white"

st.markdown(f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap');
:root {{ --ink:{theme["ink"]}; --muted:{theme["muted"]}; --panel:{theme["panel"]}; --line:{theme["line"]}; --accent:#8b7cff; }}
.stApp {{ background:{theme["bg"]}; color:var(--ink); font-family:'DM Sans',sans-serif; }}
h1,h2,h3 {{ font-family:'Space Grotesk',sans-serif; letter-spacing:-.04em; color:var(--ink); }}
.block-container {{ padding-top:2.2rem; max-width:1500px; }}
[data-testid="stSidebar"] {{ background:{theme["sidebar"]}; border-right:1px solid var(--line); }}
[data-testid="stMetric"] {{ background:{theme["metric"]}; border:1px solid var(--line); padding:18px 20px; border-radius:18px; }}
[data-testid="stMetricLabel"] {{ color:var(--muted); }}
[data-testid="stMetricValue"] {{ color:var(--ink); font-family:'Space Grotesk'; }}
.panel {{ background:var(--panel); border:1px solid var(--line); border-radius:18px; padding:20px 22px; }}
.eyebrow {{ color:#8b7cff; text-transform:uppercase; letter-spacing:.16em; font-size:.72rem; font-weight:700; }}
.muted {{ color:var(--muted); }}
div[data-testid="stFileUploader"] {{ border:1px dashed #8b7cff; border-radius:14px; padding:8px; }}
.stButton>button {{ border-radius:10px; border:1px solid #6259bc; }}
</style>
""", unsafe_allow_html=True)

def demo_data():
    dates = pd.date_range(end=pd.Timestamp.today().normalize(), periods=90, freq="D")
    rows=[]
    for channel, base, rate, views_base in [("Northstar Studio", 82000, 420, 19000),("Pixel Kitchen", 46500, 235, 11200),("The Daily Build", 128000, 610, 34000)]:
        for i, day in enumerate(dates):
            rows.append({"date":day,"channel":channel,"subscribers":int(base+i*rate+(i%9-4)*rate*.55),"views":int(views_base+i*views_base*.012+(i%7-3)*views_base*.025),"videos":max(1,int(i/14)+1)})
    return pd.DataFrame(rows)

def normalize(df):
    df=df.copy()
    aliases={"channel_name":"channel","channel_title":"channel","name":"channel","title":"channel","subscriber_count":"subscribers","subscriber_count_total":"subscribers","subscriber":"subscribers","subscribers_count":"subscribers","view_count":"views","views_count":"views","video_count":"videos","videos_count":"videos","published_at":"date","snapshot_date":"date"}
    df.columns=[str(c).strip().lower().replace(" ","_") for c in df.columns]
    df=df.rename(columns=aliases)
    df=df.loc[:,~df.columns.duplicated()]
    if "channel" not in df: df["channel"]="Imported channel"
    if "date" not in df: df["date"]=pd.Timestamp.today().normalize()
    df["date"]=pd.to_datetime(df["date"],errors="coerce")
    for c in ["subscribers","views","videos"]:
        if c not in df: df[c]=0
        df[c]=pd.to_numeric(df[c].astype(str).str.replace(",","",regex=False),errors="coerce").fillna(0)
    df=df.dropna(subset=["date"])
    if df.empty:
        raise ValueError("No valid rows remain. Check that your date column contains valid dates.")
    if (df[["subscribers","views","videos"]] < 0).any().any():
        raise ValueError("Metrics cannot be negative. Please correct the imported file.")
    return df.sort_values(["channel","date"]).reset_index(drop=True)

st.sidebar.markdown('<div class="eyebrow">CREATOR INTELLIGENCE</div>',unsafe_allow_html=True)
st.sidebar.title("CreatorIQ")
page=st.sidebar.radio("Workspace",["Overview","Channel comparison","Data explorer","About"],label_visibility="collapsed")
st.sidebar.divider()
st.sidebar.caption("YOUR DATA")
upload=st.sidebar.file_uploader("Import CSV or Excel",type=["csv","xlsx"])
if upload:
    try:
        raw=pd.read_csv(upload) if upload.name.lower().endswith(".csv") else pd.read_excel(upload)
        df=normalize(raw)
        st.sidebar.success(f"Loaded {len(df):,} rows")
    except Exception as exc:
        st.sidebar.error(f"Could not read file: {exc}")
        st.stop()
else:
    df=demo_data()
    st.sidebar.info("Showing clearly labelled sample data. Import your own export to replace it.")

channels=sorted(df["channel"].dropna().astype(str).unique().tolist())
selected=st.sidebar.multiselect("Channels",channels,default=channels[:min(3,len(channels))])
data=df[df["channel"].astype(str).isin(selected)] if selected else df.iloc[0:0]
if data.empty:
    st.warning("Choose at least one channel in the sidebar.")
    st.stop()

st.markdown('<div class="eyebrow">YOUTUBE PERFORMANCE WORKSPACE</div>',unsafe_allow_html=True)
st.title("Your channel, in focus.")
st.markdown('<p class="muted">A clear view of audience growth, reach and channel momentum.</p>',unsafe_allow_html=True)
latest=data.sort_values("date").groupby("channel",as_index=False).tail(1)
prev_date=data["date"].max()-pd.Timedelta(days=7)
prev=data[data["date"]<=prev_date].sort_values("date").groupby("channel",as_index=False).tail(1)
subs=int(latest["subscribers"].sum()); views=int(latest["views"].sum()); videos=int(latest["videos"].sum())
prior_subs=int(prev["subscribers"].sum()) if not prev.empty else 0
growth=(subs-prior_subs)/prior_subs*100 if prior_subs else 0
c1,c2,c3,c4=st.columns(4)
c1.metric("Subscribers",f"{subs:,}",f"{growth:+.1f}% vs prior snapshot")
c2.metric("Views",f"{views:,}")
c3.metric("Channels tracked",f"{data['channel'].nunique():,}")
c4.metric("Videos (latest)",f"{videos:,}")
st.write("")
if page=="Overview":
    left,right=st.columns([1.7,1])
    with left:
        st.markdown('<div class="panel">',unsafe_allow_html=True)
        st.subheader("Audience growth")
        st.caption("Subscriber history · selected channels")
        fig=px.line(data,x="date",y="subscribers",color="channel",markers=False)
        fig.update_layout(template=plotly_template,paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)",margin=dict(l=0,r=0,t=15,b=0),legend_title_text="",xaxis_title="",yaxis_title="Subscribers",hovermode="x unified")
        st.plotly_chart(fig,use_container_width=True)
        st.markdown('</div>',unsafe_allow_html=True)
    with right:
        st.markdown('<div class="panel">',unsafe_allow_html=True)
        st.subheader("Views over time")
        fig=px.area(data,x="date",y="views",color="channel")
        fig.update_layout(template="plotly_dark",paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)",margin=dict(l=0,r=0,t=15,b=0),legend_title_text="",xaxis_title="",yaxis_title="Views")
        st.plotly_chart(fig,use_container_width=True)
        st.markdown('</div>',unsafe_allow_html=True)
    st.write("")
    st.subheader("Latest channel snapshot")
    st.dataframe(latest[["channel","date","subscribers","views","videos"]].sort_values("subscribers",ascending=False),use_container_width=True,hide_index=True)
elif page=="Channel comparison":
    st.subheader("Compare channel performance")
    a,b=st.columns(2)
    with a:
        fig=px.bar(latest.sort_values("subscribers",ascending=False),x="channel",y="subscribers",color="channel",title="Subscribers")
        fig.update_layout(template="plotly_dark",showlegend=False,paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)")
        st.plotly_chart(fig,use_container_width=True)
    with b:
        fig=px.bar(latest.sort_values("views",ascending=False),x="channel",y="views",color="channel",title="Views")
        fig.update_layout(template="plotly_dark",showlegend=False,paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)")
        st.plotly_chart(fig,use_container_width=True)
    st.dataframe(latest[["channel","subscribers","views","videos"]].sort_values("subscribers",ascending=False),use_container_width=True,hide_index=True)
elif page=="Data explorer":
    st.subheader("Explore and export your data")
    query=st.text_input("Search channel name")
    shown=data[data["channel"].str.contains(query,case=False,na=False)] if query else data
    st.dataframe(shown,use_container_width=True,hide_index=True)
    csv=shown.to_csv(index=False).encode("utf-8")
    st.download_button("Download filtered CSV",csv,"creatoriq-data.csv","text/csv")
    out=BytesIO()
    with pd.ExcelWriter(out,engine="openpyxl") as writer: shown.to_excel(writer,index=False,sheet_name="Analytics")
    st.download_button("Download Excel workbook",out.getvalue(),"creatoriq-analytics.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
else:
    st.subheader("About CreatorIQ")
    st.markdown("""
    CreatorIQ turns channel history into a practical analytics workspace.

    **Data sources**
    - Import a CSV or Excel export containing a date and channel metrics.
    - Connect an official YouTube Data API integration in a future iteration.
    - Sample data is synthetic and is labelled as such; it is never presented as live YouTube data.

    **Expected columns**: `date`, `channel`, `subscribers`, `views`, and `videos`.
    Column aliases such as `subscriber_count` and `view_count` are also recognized.
    """)
st.caption("CreatorIQ · Sample figures are illustrative unless you import your own dataset. Not affiliated with YouTube or Social Blade.")
