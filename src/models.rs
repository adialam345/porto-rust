use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileData {
    pub name: String,
    pub role1: String,
    pub role2: String,
    pub role3: String,
    pub hero_bio: String,
    pub about_headline1: String,
    pub about_headline2: String,
    pub about_bio: String,
    pub profile_image: String,
    pub cv_url: String,
    pub github_url: String,
    pub linkedin_url: String,
    pub instagram_url: String,
    pub whatsapp_url: Option<String>,
    pub email: String,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub seo_keywords: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectItem {
    pub id: i32,
    pub title: String,
    pub description: String,
    pub tags: Vec<String>,
    pub image: String,
    pub link: String,
    pub is_featured: bool,
    pub is_active: bool,
    pub display_order: i32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EducationItem {
    pub id: i32,
    pub institution: String,
    pub degree: String,
    pub period: String,
    pub description: String,
    pub location: Option<String>,
    pub skills: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CertificateItem {
    pub id: i32,
    pub title: String,
    pub issuer: String,
    pub issue_date: String,
    pub credential_url: Option<String>,
    pub pdf_url: Option<String>,
    pub image: Option<String>,
    pub skills: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PortfolioData {
    pub profile: ProfileData,
    pub projects: Vec<ProjectItem>,
    pub education: Vec<EducationItem>,
    pub certificates: Vec<CertificateItem>,
}

pub fn default_profile() -> ProfileData {
    ProfileData {
        name: "Adi Alam Sami Aji".into(),
        role1: "I'm a".into(),
        role2: "FULL-STACK".into(),
        role3: "DEVELOPER & SOFTWARE ENGINEER".into(),
        hero_bio: "I am an Information Technology graduate from Politeknik Negeri Madiun, specializing in Full-Stack Web & Mobile Development, Software Engineering, Computer Networking, and Cybersecurity.".into(),
        about_headline1: "where".into(),
        about_headline2: "EXPERIENCE BUILDS CHARACTER".into(),
        about_bio: "Saya adalah lulusan D3 Teknik Informatika Politeknik Negeri Madiun (2023–2026) dengan fondasi yang kuat dalam pengembangan aplikasi web & mobile (frontend dan backend), jaringan komputer, serta keamanan siber. Berpengalaman kerja sebagai IT & Network Engineer Intern di Amins Project Teknologi Indonesia dan Technical Support Intern di Notepro Teknikatama, mencakup konfigurasi router MikroTik, penataan infrastruktur jaringan, pengawasan sistem CCTV, serta pengembangan aplikasi web modern menggunakan Laravel, Node.js, Next.js, Python, Tailwind CSS, Firebase, dan Kotlin. Didukung oleh sertifikasi BNSP sebagai Junior Web Developer dan Junior Cyber Security, saya berkomitmen untuk menciptakan solusi perangkat lunak yang aman, responsif, dan inovatif.".into(),
        profile_image: "/profile.webp".into(),
        cv_url: "/CV_Adi_Alam_Sami_Aji_1.pdf".into(),
        github_url: "https://github.com/adialam345".into(),
        linkedin_url: "https://www.linkedin.com/in/adi-alam-sami-aji-a62234334/".into(),
        instagram_url: "https://www.instagram.com/kidiepie_/".into(),
        whatsapp_url: Some("https://wa.me/6287823872633".into()),
        email: "adialam347@gmail.com".into(),
        seo_title: Some(String::new()),
        seo_description: Some(String::new()),
        seo_keywords: Some("Adi Alam Sami Aji, kidiepie, kidiepie.tech, Full-Stack Developer Indonesia, Software Engineer, Politeknik Negeri Madiun, Teknik Informatika".into()),
    }
}

pub fn default_projects() -> Vec<ProjectItem> {
    vec![
        ProjectItem {
            id: 1,
            title: "PONPES MIFTAHUL HUDA | WEBSITE".into(),
            description: "Pondok Pesantren Miftahul Huda: Sebuah sistem informasi berbasis web menggunakan Laravel untuk manajemen lembaga pendidikan. Fitur utama meliputi autentikasi berbasis peran, manajemen konten dinamis, pendaftaran siswa online, antarmuka responsif, dan arsitektur database yang efisien.".into(),
            tags: vec!["Laravel".into(), "Tailwind CSS".into()],
            image: "/ponpes.webp".into(),
            link: "https://github.com/adialam345/ponpes_miftahulhuda".into(),
            is_featured: true,
            is_active: true,
            display_order: 0,
        },
        ProjectItem {
            id: 2,
            title: "SISTOK GUDANG | MOBILE".into(),
            description: "Sisitok Gudang: Adalah aplikasi Android untuk memantau dan mengelola inventaris gudang secara real-time. Fitur utama mencakup pencatatan barang masuk/keluar, manajemen pemasok, autentikasi pengguna, dan sinkronisasi data melalui API dengan arsitektur MVVM dan basis data lokal.".into(),
            tags: vec!["Kotlin".into()],
            image: "/apkgudang.webp".into(),
            link: "https://github.com/adialam345/sistok_gudang".into(),
            is_featured: false,
            is_active: true,
            display_order: 1,
        },
        ProjectItem {
            id: 3,
            title: "MONITORING SENSOR | MOBILE".into(),
            description: "Monitoring Sensor: Sebuah aplikasi Android untuk memantau data sensor secara real-time menggunakan teknologi Internet of Things (IoT) dan Firebase Realtime Database. Fitur utama meliputi integrasi layanan Google dan antarmuka modern berbasis Material Design untuk tampilan yang intuitif dan responsif.".into(),
            tags: vec!["Kotlin".into(), "Firebase".into(), "IOT".into()],
            image: "/sensoriot.webp".into(),
            link: "https://github.com/adialam345/aplikasi-monitoring-sensor-IOT".into(),
            is_featured: false,
            is_active: true,
            display_order: 2,
        },
        ProjectItem {
            id: 4,
            title: "IOT SMART LAMP | WEBSITE".into(),
            description: "IoT Smart Lamp Monitoring & Control: Sebuah sistem IoT berbasis web untuk memantau dan mengontrol lampu secara real-time menggunakan Firebase Realtime Database. Fitur utama meliputi pemantauan status perangkat, mode otomatis dan manual, deteksi gerakan dengan sensor PIR, serta antarmuka web responsif untuk kendali lampu.".into(),
            tags: vec!["IOT".into(), "Firebase".into()],
            image: "/iotlampu.webp".into(),
            link: "https://github.com/adialam345/iot-lampu".into(),
            is_featured: false,
            is_active: true,
            display_order: 3,
        },
        ProjectItem {
            id: 5,
            title: "ABSENSI PROJECT | WEBSITE".into(),
            description: "Sistem Absensi Digital: Sebuah aplikasi web untuk manajemen absensi karyawan dengan fitur canggih seperti deteksi lokasi dengan radius, foto selfie untuk verifikasi kehadiran, dan dashboard real-time. Dibangun menggunakan Laravel dan Tailwind CSS dengan fitur keamanan tinggi dan antarmuka yang user-friendly.".into(),
            tags: vec!["Laravel".into(), "Tailwind CSS".into(), "GPS".into(), "Camera API".into()],
            image: "/absensi.webp".into(),
            link: "https://github.com/adialam345/absensi-notepro".into(),
            is_featured: false,
            is_active: true,
            display_order: 4,
        },
        ProjectItem {
            id: 6,
            title: "LAUNDRY SYSTEM | WEBSITE".into(),
            description: "Sistem Manajemen Laundry: Sebuah aplikasi web untuk pengelolaan transaksi laundry, manajemen pelanggan, pelacakan status cucian (proses, cuci, setrika, selesai), cetak nota/struk, dan laporan keuangan. Dibangun menggunakan Laravel dan Tailwind CSS dengan antarmuka yang responsif dan efisien.".into(),
            tags: vec!["Laravel".into(), "Tailwind CSS".into()],
            image: "/laundry.webp".into(),
            link: "https://github.com/adialam345/laundry".into(),
            is_featured: false,
            is_active: true,
            display_order: 5,
        },
    ]
}

pub fn default_education() -> Vec<EducationItem> {
    vec![EducationItem {
        id: 1,
        institution: "Politeknik Negeri Madiun".into(),
        degree: "D3 Teknik Informatika (Information Technology)".into(),
        period: "2023 - 2026".into(),
        description: "Fokus pada Software Engineering, Full-Stack Web Development (Laravel & React), Mobile App Development (Kotlin), Internet of Things (IoT), serta Computer Networking & Cybersecurity.".into(),
        location: Some("Madiun, Jawa Timur".into()),
        skills: vec![
            "Laravel".into(),
            "React".into(),
            "Kotlin".into(),
            "Python".into(),
            "IoT".into(),
            "Cybersecurity".into(),
            "MySQL".into(),
            "Node.js".into(),
        ],
    }]
}

pub fn default_certificates() -> Vec<CertificateItem> {
    vec![
        CertificateItem {
            id: 1,
            title: "Junior Web Developer".into(),
            issuer: "Sertifikasi Kompetensi / BNSP".into(),
            issue_date: "2024".into(),
            skills: vec!["Laravel".into(), "React".into(), "Node.js".into(), "MySQL".into(), "PHP".into(), "Software Engineering".into()],
            credential_url: Some("/junior-web-developer.pdf".into()),
            pdf_url: Some("/junior-web-developer.pdf".into()),
            image: Some("/junior-web-developer.webp".into()),
        },
        CertificateItem {
            id: 2,
            title: "Junior Cyber Security".into(),
            issuer: "Sertifikasi Kompetensi / BNSP".into(),
            issue_date: "2024".into(),
            skills: vec!["Networking".into(), "Cyber Security".into(), "Penetration Testing".into(), "Security Audit".into()],
            credential_url: Some("/junior-cyber-security.pdf".into()),
            pdf_url: Some("/junior-cyber-security.pdf".into()),
            image: Some("/junior-cyber-security.webp".into()),
        },
        CertificateItem {
            id: 3,
            title: "IoT & Mobile Application Development with Kotlin".into(),
            issuer: "Politeknik Negeri Madiun".into(),
            issue_date: "2023".into(),
            skills: vec!["Kotlin".into(), "Firebase".into(), "IoT Sensors".into(), "Material Design".into()],
            credential_url: Some("https://github.com/adialam345".into()),
            pdf_url: None,
            image: None,
        },
        CertificateItem {
            id: 4,
            title: "MikroTik Certified Network Associate (MTCNA)".into(),
            issuer: "MikroTik Academy / PNM".into(),
            issue_date: "2023".into(),
            skills: vec!["MikroTik RouterOS".into(), "Routing".into(), "Subnetting".into(), "Bandwidth Management".into(), "Firewall".into()],
            credential_url: Some("https://github.com/adialam345".into()),
            pdf_url: None,
            image: None,
        },
        CertificateItem {
            id: 5,
            title: "IT & Network Technical Support Specialist".into(),
            issuer: "Notepro Teknikatama".into(),
            issue_date: "2023".into(),
            skills: vec!["Network Infrastructure".into(), "CCTV Surveillance".into(), "Troubleshooting".into(), "Hardware Maintenance".into()],
            credential_url: Some("https://github.com/adialam345".into()),
            pdf_url: None,
            image: None,
        },
    ]
}

