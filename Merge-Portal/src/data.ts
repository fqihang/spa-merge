import { syncSubtopicContributors } from "./topic-model";
import type { CompiledReport, Feedback, ProductLine, PublishedReport, Push, TopicGroup } from "./types";

export const productLines: ProductLine[] = [
  {
    key: "shopeepay",
    name: "ShopeePay",
    superAdminEmail: "qihang.feng@shopee.com",
    defaultTopicKey: "payment-processing"
  },
  {
    key: "dp",
    name: "DP",
    superAdminEmail: "qihang.feng@shopee.com"
  }
];

const baseTopicGroups: TopicGroup[] = [
  {
    id: "domain-payment-processing",
    productLineKey: "shopeepay",
    key: "payment-processing",
    name: "Payment Processing",
    level: "L1",
    theme: "Payment Processing",
    metrics: [],
    pic: "Jenson",
    memberCount: 1,
    contributors: [
      {
        id: "pic-payment-processing-jenson",
        key: "jenson",
        name: "Jenson",
        email: "Jenson@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Payment Processing.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "domain-acquire-services",
    productLineKey: "shopeepay",
    key: "acquire-services",
    name: "Acquire Services",
    level: "L1",
    theme: "Acquire Services",
    metrics: [],
    pic: "Jack",
    memberCount: 1,
    contributors: [
      {
        id: "pic-acquire-services-jack",
        key: "jack",
        name: "Jack",
        email: "Jack@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Acquire Services.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "domain-merchant-services",
    productLineKey: "shopeepay",
    key: "merchant-services",
    name: "Merchant Services",
    level: "L1",
    theme: "Merchant Services",
    metrics: [],
    pic: "Jack",
    memberCount: 1,
    contributors: [
      {
        id: "pic-merchant-services-jack",
        key: "jack",
        name: "Jack",
        email: "Jack@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Merchant Services.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  },
  {
    id: "domain-promotion",
    productLineKey: "shopeepay",
    key: "promotion",
    name: "Promotion",
    level: "L1",
    theme: "Promotion",
    metrics: [],
    pic: "zhaoyu",
    memberCount: 1,
    contributors: [
      {
        id: "pic-promotion-zhaoyu",
        key: "zhaoyu",
        name: "zhaoyu",
        email: "zhaoyu@shopee.com",
        role: "pic",
        active: true
      }
    ],
    description: "ShopeePay Domain for Promotion.",
    cadence: "weekly",
    lifecycleStatus: "ongoing",
    inboxStatus: { newReports: 0, newSignals: 0, pendingFeedback: 0 }
  }
];

export const topicGroups: TopicGroup[] = syncSubtopicContributors(baseTopicGroups);

export const pushes: Push[] = [];

export const feedbacks: Feedback[] = [];

export const compiledReports: CompiledReport[] = [];

export const publishedReports: PublishedReport[] = [];
