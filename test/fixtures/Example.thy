theory Example
  imports Main
begin

section \<open>Lists\<close>

text \<open>Reversal is an involution; see @{term "rev (rev xs)"}.\<close>

fun app :: "'a list \<Rightarrow> 'a list \<Rightarrow> 'a list" where
  "app [] ys = ys"
| "app (x # xs) ys = x # app xs ys"

(* a (* nested *) comment *)
lemma app_Nil2 [simp]: "app xs [] = xs"
  by (induction xs) auto

lemma rev_rev: "\<forall>xs. rev (rev xs) = xs" \<comment> \<open>classic\<close>
proof (intro allI)
  fix xs :: "'a list"
  show "rev (rev xs) = xs" by simp
qed

definition f :: "nat \<Rightarrow> nat" where
  "f x\<^sub>1 = (\<lambda>y. x\<^sub>1 + y\<^sup>2) 0"

lemma "\<lbrakk>A; B\<rbrakk> \<Longrightarrow> A \<and> B \<and> (\<exists>x\<^bsub>ij\<^esub>. P x\<^bsub>ij\<^esub>)"
  by blast

end
