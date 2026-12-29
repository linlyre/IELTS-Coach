export type Task2QuestionType =
  | "Opinion"
  | "Discussion"
  | "Advantages/Disadvantages"
  | "Problem/Solution"
  | "Two-part";

export type PromptBankItem = {
  id: string;
  title: string;
  questionType: Task2QuestionType;
  questionTypeLabel: string;
  category: string;
  prompt: string;
  strategyTip: string;
};

export const QUESTION_TYPE_TABS: Array<{
  value: "all" | Task2QuestionType;
  label: string;
}> = [
  { label: "全部题型", value: "all" },
  { label: "观点同意", value: "Opinion" },
  { label: "双边讨论", value: "Discussion" },
  { label: "利弊分析", value: "Advantages/Disadvantages" },
  { label: "问题解决", value: "Problem/Solution" },
  { label: "双问题", value: "Two-part" },
];

export const TASK2_PROMPT_BANK: PromptBankItem[] = [
  {
    id: "op-online-learning",
    title: "在线教育与传统课堂",
    questionType: "Opinion",
    questionTypeLabel: "观点同意",
    category: "教育 / 科技",
    prompt:
      "Some people believe that online learning is more effective than traditional classroom learning. To what extent do you agree or disagree?",
    strategyTip:
      "审题要点：开头即明确 agree / disagree 程度（全赞同、全反对或部分同意），主体段立场保持首尾一致。",
  },
  {
    id: "op-ai-jobs",
    title: "人工智能替代人力",
    questionType: "Opinion",
    questionTypeLabel: "观点同意",
    category: "科技 / 职场",
    prompt:
      "In the future, artificial intelligence will replace most human jobs, leading to widespread unemployment. Do you agree or disagree?",
    strategyTip:
      "审题要点：注意 most 和 widespread 等绝对限定词，可通过区分重复性岗位与创造性岗位深化论证。",
  },
  {
    id: "op-public-health",
    title: "政府预防性健康投入",
    questionType: "Opinion",
    questionTypeLabel: "观点同意",
    category: "政府 / 健康",
    prompt:
      "Governments should spend more money on preventing diseases than on treating patients who are already ill. To what extent do you agree or disagree?",
    strategyTip:
      "审题要点：紧扣财政优先级对比（prevention vs treatment），用具体政策例子支撑长期成本效益。",
  },
  {
    id: "ds-public-transport",
    title: "公共交通与修建新路",
    questionType: "Discussion",
    questionTypeLabel: "双边讨论",
    category: "环境 / 交通",
    prompt:
      "Some people think governments should invest more in public transportation rather than building new roads. Discuss both views and give your opinion.",
    strategyTip:
      "审题要点：必须公平展开双方观点并明确给出个人倾向，切忌只详细写一方而草草略过另一方。",
  },
  {
    id: "ds-study-abroad",
    title: "出国留学与本土深造",
    questionType: "Discussion",
    questionTypeLabel: "双边讨论",
    category: "教育 / 社会",
    prompt:
      "Some people think students should study abroad, while others believe it is better to study in their own country. Discuss both views and give your opinion.",
    strategyTip:
      "审题要点：比较视野拓展/学术资源与经济成本/家庭支持两套逻辑，在结论明确呼应个人判断。",
  },
  {
    id: "ds-work-life",
    title: "高薪工作与生活平衡",
    questionType: "Discussion",
    questionTypeLabel: "双边讨论",
    category: "职场 / 社会",
    prompt:
      "Some people believe that a high salary is the most important factor when choosing a job, while others think job satisfaction matters more. Discuss both views and give your opinion.",
    strategyTip:
      "审题要点：围绕 young graduates 与资深从业者等不同人群展开，让论证更具层次与说服力。",
  },
  {
    id: "ad-remote-work",
    title: "远程办公常态化",
    questionType: "Advantages/Disadvantages",
    questionTypeLabel: "利弊分析",
    category: "职场 / 科技",
    prompt:
      "More and more employees are allowed to work from home instead of commuting to an office. Do the advantages of this trend outweigh the disadvantages?",
    strategyTip:
      "审题要点：除分析利弊外必须回应 outweigh，明确哪一侧分量更重并贯穿主体段比较。",
  },
  {
    id: "ad-tourism",
    title: "国际旅游业扩张",
    questionType: "Advantages/Disadvantages",
    questionTypeLabel: "利弊分析",
    category: "文化 / 环境",
    prompt:
      "International tourism has become cheaper and more accessible than ever before. What are the advantages and disadvantages of this development?",
    strategyTip:
      "审题要点：未要求表态 outweigh 时保持客观平衡，分别从经济文化收益与生态/本地社区冲击展开。",
  },
  {
    id: "ad-gap-year",
    title: "高中毕业后间隔年",
    questionType: "Advantages/Disadvantages",
    questionTypeLabel: "利弊分析",
    category: "教育 / 成长",
    prompt:
      "Some students choose to work or travel for a year between finishing high school and starting university. Do the advantages outweigh the disadvantages?",
    strategyTip:
      "审题要点：用真实场景说明独立性培养与学业衔接风险，避免空泛写 good experience。",
  },
  {
    id: "ps-cities-crowded",
    title: "大城市人口过度拥挤",
    questionType: "Problem/Solution",
    questionTypeLabel: "问题解决",
    category: "城市 / 社会",
    prompt:
      "Many cities around the world are becoming increasingly crowded. What problems does this cause, and what solutions can be taken?",
    strategyTip:
      "审题要点：确保 solution 与上文提出的 problem 一一对应，写出具体执行主体与预期结果。",
  },
  {
    id: "ps-plastic-waste",
    title: "一次性塑料污染",
    questionType: "Problem/Solution",
    questionTypeLabel: "问题解决",
    category: "环境 / 政府",
    prompt:
      "The use of single-use plastic products has caused serious environmental damage. Why is this happening, and what measures can governments and individuals take?",
    strategyTip:
      "审题要点：题目点名 governments and individuals 两个主体，解决方案段必须同时覆盖双方职责。",
  },
  {
    id: "ps-youth-sedentary",
    title: "青少年缺乏运动",
    questionType: "Problem/Solution",
    questionTypeLabel: "问题解决",
    category: "健康 / 教育",
    prompt:
      "Children and teenagers today spend far less time doing physical exercise than previous generations. What are the main causes of this problem, and how can it be solved?",
    strategyTip:
      "审题要点：分析学业压力与屏幕时间两类成因，对应给出学校课程改革与家庭习惯引导方案。",
  },
  {
    id: "tp-museums",
    title: "博物馆的当代价值",
    questionType: "Two-part",
    questionTypeLabel: "双问题",
    category: "文化 / 教育",
    prompt:
      "Nowadays many people get information about history and art directly from the internet. Why do museums still matter, and how can they attract more young visitors?",
    strategyTip:
      "审题要点：主体段建议一段专注回答第一问，一段专注回答第二问，切勿遗漏任意小问。",
  },
  {
    id: "tp-consumerism",
    title: "年轻群体消费主义",
    questionType: "Two-part",
    questionTypeLabel: "双问题",
    category: "社会 / 经济",
    prompt:
      "People today are buying more products that they do not actually need. Why is this happening, and is this a positive or negative development?",
    strategyTip:
      "审题要点：第一问讲清社媒营销与攀比心理，第二问给出清晰正负评价，注意两者逻辑衔接。",
  },
  {
    id: "tp-aging-society",
    title: "人口老龄化挑战",
    questionType: "Two-part",
    questionTypeLabel: "双问题",
    category: "社会 / 政府",
    prompt:
      "In many countries, people are living longer than ever before. What challenges does an aging population create, and how should societies prepare for this shift?",
    strategyTip:
      "审题要点：将医疗养老压力与劳动力结构变化具象化，避免泛泛而谈“政府应该重视”。",
  },
];
