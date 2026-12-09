const PEOPLE_DATA = {
  leadership: [
    {
      id: "principal",
      name: "Dr. Sanjay H A",
      role: "Principal",
      affiliation: "BMS Institute of Technology & Management",
      interests: [],
      bio: "Principal of BMS Institute of Technology & Management."
    },
    {
      id: "hod-cse",
      name: "Dr. Satish Kumar T",
      role: "Professor & HOD, CSE",
      affiliation: "Department of Computer Science & Engineering",
      interests: [],
      bio: "Professor and Head of the Department of Computer Science & Engineering."
    },
    {
      id: "lead-architect",
      name: "IndraKumar D R",
      role: "Lead Architect",
      affiliation: "CSE Division 2",
      interests: [],
      bio: "Lead Architect for CSE Division 2."
    }
  ],
  students: [
    { name: "Poorvik A", podId: "pod-01", role: "Core ML Engineer", guide: "Prof. Priyanka MR", photoId: "1LD1qADE5PwLqresjLPRChfqFYZ7ol6jv", profileUrl: "https://www.linkedin.com/in/poorvik-gowda-362a2a32b/" },
    { name: "Prajwal DN", podId: "pod-05", role: "Systems Lead", guide: "Dr. Usha B A", photoId: "1-YgENjLlWIgSl2tc00i2y4y1MzO6l01O", profileUrl: "https://www.linkedin.com/in/prajwal-dn" },
    { name: "Parasmani Kushwaha", podId: "pod-03", role: "Pod Anchor", guide: "Dr. Gireesh Babu C N", photoId: "10fTK8VL4utb_OK03Ife9A7ghZzvH_8Kg", profileUrl: "https://www.linkedin.com/in/parasmanikushwaha" },
    { name: "Pratap Veera Sai Pranav", podId: "pod-02", role: "Systems Lead", guide: "Dr. Shoba M", photoId: "1N8HRqyAa1oeXnWcwizWZ7O7ZjxtCqBS7", profileUrl: "https://www.linkedin.com/in/pratap-veera-sai-pranav-a32353369" },
    { name: "Varanasi Harshith", podId: "pod-02", role: "Core ML Engineer", guide: "Dr. Shoba M", photoId: "1PfZZafsKI7vyXgA9apm22-G-GMLisdSD", profileUrl: "https://www.linkedin.com/in/harshith-varanasi-660967384" },
    { name: "K Bhavyashree", podId: "pod-02", role: "QA/Benchmark Lead", guide: "Dr. Shoba M", photoId: "1T9twDZl6DvF5vEuRAAlM9yjlkZeehNOO", profileUrl: "https://www.linkedin.com/in/k-bhavyashree-444621385" },
    { name: "N Sharath", podId: "pod-05", role: "QA/Benchmark Lead", guide: "Dr. Usha B A", photoId: "1y1foMPcvrQ6tvj3biravi64SoQ9YSPfn", profileUrl: "https://www.linkedin.com/in/n-sharath-816687384" },
    { name: "Chandana H R", podId: "pod-01", role: "Pod Anchor", guide: "Prof. Priyanka MR", photoId: "1jGdz-K5R_UoXIM6qVeDVSW_4jyYDdKgG", profileUrl: "" },
    { name: "Anish Madhyastha", podId: "pod-04", role: "Systems Lead", guide: "Prof. Shama H M", photoId: "1SZvrHcViPWgdSWQrr8bveVo8BWnnH5yx", profileUrl: "https://www.linkedin.com/in/anish-madhyastha-5bbaa5381" },
    { name: "Tarun Agdi", podId: "pod-03", role: "Core ML Engineer", guide: "Dr. Gireesh Babu C N", photoId: "1D8PBE1fZaWdz9m4PkUAeqzRMtHbbBZ45", profileUrl: "https://www.linkedin.com/in/tarun-agdi-793b36379/" },
    { name: "Saiksha S N", podId: "pod-04", role: "Pod Anchor", guide: "Prof. Shama H M", photoId: "11gJ3L_jgOsM9WWY833LGL4pIsVyzihjk", profileUrl: "https://www.linkedin.com/in/saiksha-s-n-12991b383" },
    { name: "Prathibha K R", podId: "pod-02", role: "Data Lead", guide: "Dr. Shoba M", photoId: "1ym6MVPxXxRa71YGzrfV0OXS3dhGp0A99", profileUrl: "https://www.linkedin.com/in/prathibha-k-r" },
    { name: "Naveen Kumar T C", podId: "pod-06", role: "QA/Benchmark Lead", guide: "Prof. Indrakumar D R", photoId: "19wAJjy3dftuGAA7t5NFngZHpFMFhol-z", profileUrl: "https://www.linkedin.com/in/naveen-kumar-t-c-059817383" },
    { name: "D Rohith Kanchi", podId: "pod-06", role: "Data Lead", guide: "Prof. Indrakumar D R", photoId: "14NF0mt3XLazwE2dQzwNki3TDXDHI3PG6", profileUrl: "https://www.linkedin.com/in/rohith-kanchi-26b433371" },
    { name: "Nishanth Sai G", podId: "pod-03", role: "QA/Benchmark Lead", guide: "Dr. Gireesh Babu C N", photoId: "194aPytESF1JMBjtv0iU97gptPg2NlPBh", profileUrl: "https://www.linkedin.com/in/nishanth-sai-g-636515369" },
    { name: "Nedium Chandana", podId: "pod-01", role: "Systems Lead", guide: "Prof. Soujanya SD", photoId: "12-tYEsD9HLVPsQoT-IaZOuqP54uSN10r", profileUrl: "https://www.linkedin.com/in/chandana-nedium-b7329732a/" },
    { name: "Alisha Anthony", podId: "pod-04", role: "Data Lead", guide: "Prof. Shama H M", photoId: "1-J0Fpxc1BvnnQwq4NWqBe2ev1EEBUq3f", profileUrl: "https://www.linkedin.com/in/alisha-anthony-1009a8366" },
    { name: "Tanu Shree", podId: "pod-04", role: "Data Lead", guide: "Prof. Shama H M", photoId: "1p4lYg7YqLM_EUQkzRU4H94BXk26bH_Dc", profileUrl: "https://www.linkedin.com/in/tanu-shree-10a923353" },
    { name: "Sonika K", podId: "pod-01", role: "QA/Benchmark Lead", guide: "Prof. Priyanka MR", photoId: "1BNDHWqHxQG_qwvrlsB-N17cInNzp59lX", profileUrl: "https://www.linkedin.com/in/sonika-k-153136384" },
    { name: "Sai Samarth Mahesh Majalikar", podId: "pod-06", role: "Pod Anchor", guide: "Prof. Indrakumar D R", photoId: "1TsnAWKifBq-4F18mOO5SGNjdJjKv-tx6", profileUrl: "https://www.linkedin.com/in/sai-samarth-179804383/" },
    { name: "Chandana G V", podId: "pod-01", role: "Data Lead", guide: "Prof. Priyanka MR", photoId: "1rUBM9qUkCnQntcWNlPs18X2JmemnC4Vp", profileUrl: "" },
    { name: "Sanjana", podId: "pod-01", role: "Systems Lead", guide: "Prof. Priyanka MR", photoId: "1EUTOIeB5A4jVZE1k16nlt4dmCpHnYosR", profileUrl: "" },
    { name: "Ujjwal Jain", podId: "pod-06", role: "Systems Lead", guide: "Prof. Indrakumar D R", photoId: "1b4RPwpT3JS4xLb9QlZdXly9N3voBPn0r", profileUrl: "https://www.linkedin.com/in/ujjwal-jain-9754a4367" },
    { name: "Siddharth Gupta", podId: "pod-05", role: "Data Lead", guide: "Prof. Bhagyashree P Pujeri", photoId: "1a8TtH4F22T3E-atHA8oTUENdkoKduRR-", profileUrl: "https://www.linkedin.com/in/thesiddharthagupta/" },
    { name: "Shamanth S Kulkarni", podId: "pod-05", role: "Pod Anchor", guide: "Prof. Indrakumar D R", photoId: "17lR0rndSCUxGDtIYELn7ntzU3CQt7FFJ", profileUrl: "https://in.linkedin.com/in/shamanth-kulkarni-039206382" },
    { name: "G R Divyashree", podId: "pod-04", role: "Systems Lead", guide: "Prof. Shama H M", photoId: "12meJk9ff72WmlabCzykufEkGmSc4h0NL", profileUrl: "" },
    { name: "S Harsha Vardhan", podId: "pod-03", role: "QA/Benchmark Lead", guide: "Dr. Gireesh Babu C N", photoId: "1egxxHgLKbj7Sgz3pwz58op6T6CV1sJdh", profileUrl: "https://www.linkedin.com/in/s-harsha-vardhan-104454384" },
    { name: "M. Jyoshna Reddy", podId: "pod-01", role: "Systems Lead", guide: "Prof. Soujanya SD", photoId: "1UFKHa3RTq90fjCpKkitoXanawiU3S1Ww", profileUrl: "https://www.linkedin.com/in/jyoshna-reddy-3bb00732a" },
    { name: "Priyanka B", podId: "pod-01", role: "QA/Benchmark Lead", guide: "Prof. Soujanya SD", photoId: "1PtmTsso3mh1VtvgRHhJHpfTPSmvaYtkt", profileUrl: "https://www.linkedin.com/in/priyanka-b-30180634b/" },
    { name: "Harshitha M", podId: "pod-01", role: "Core ML Engineer", guide: "Prof. Soujanya SD", photoId: "1zJIAKHFsVXkGcevg4qLdOlqljzMoPgt5", profileUrl: "https://github.com/Harshitha2476", profileLabel: "GitHub" },
    { name: "Akinapally Deepika", podId: "pod-01", role: "Data Lead", guide: "Prof. Soujanya SD", photoId: "1XfMAXjmB_NLqjXUpGNS6JCg1sMvgAsL-", profileUrl: "https://www.linkedin.com/in/akinapally-deepika-870235331" }
  ],
  councils: [
    {
      id: "github-ops",
      councilName: "GitHub Ops",
      members: "6 GitHub Leads, 1 per pod",
      assignedPod: "All six pods",
      mandate: "Repository branching, PR templates, and GitHub Actions linters. The council can block merges, freeze broken branches, enforce CI/CD checks, and audit repository permissions."
    },
    {
      id: "compute-infra",
      councilName: "Compute & Infra",
      members: "6 Systems Leads, 1 per pod",
      assignedPod: "All six pods",
      mandate: "GPU queues, memory/VRAM leaks, and Docker provisioning. The council can reprioritise queues, end leaking or stalled jobs, enforce storage quotas, and require Docker builds."
    },
    {
      id: "docs-paper",
      councilName: "Docs & Paper",
      members: "6 QA/Docs Leads, 1 per pod",
      assignedPod: "All six pods",
      mandate: "Overleaf templates, BibTeX citation hygiene, and vector plots. The council can hold submissions until formatting, citation, figure, and reproducibility checks pass."
    },
    {
      id: "discord-sync",
      councilName: "Discord & Sync",
      members: "6 Pod Anchors, 1 per pod",
      assignedPod: "All six pods",
      mandate: "Daily asynchronous stand-ups and cross-pod dependencies. The council can enforce stand-ups, assign blocker deadlines, and escalate stalled dependencies."
    }
  ]
};
